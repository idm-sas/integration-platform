import { createHash } from 'crypto';
import { InjectQueue } from '@nestjs/bullmq';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Queue } from 'bullmq';
import type Redis from 'ioredis';
import { DataSource, EntityManager, Repository } from 'typeorm';

import { InternalJwtPayload } from '../../internal-auth/internal-auth.service';
import { SubmitStockOpnameLinesDto } from './dto/submit-stock-opname-lines.dto';
import {
  OPNAME_DOC_STATUS,
  SasOpnameHeader,
} from '../../../database/entities/sas-opname-header.entity';
import {
  OPNAME_LINE_STATUS,
  OPNAME_RECHECK_STATUS,
  SasOpnameLine,
} from '../../../database/entities/sas-opname-line.entity';
import { SasInventorySnapshot } from '../../../database/entities/sas-inventory-snapshot.entity';
import { SasUserAccount } from '../../../database/entities/sas-user-account.entity';
import { IdempiereService } from '../../../idempiere/idempiere.service';
import {
  RECHECK_OPNAME_JOB,
  RecheckOpnameJobPayload,
  STOCK_OPNAME_QUEUE,
} from './stock-opname.queue';
import { StockOpnameQueryDto } from './dto/stock-opname-query.dto';

export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

export interface LineDriftSummary {
  lineId: string;
  productId: string;
  mProductId: number | null;
  snapshotStock: number;
  latestStockOnHand: number;
  stockOpname: number;
  stockVariance: number;
  stockDrift: number;
}

interface SnapshotInfo {
  stockOnHand: number;
  snapshotAt: Date | null;
}

interface ResolvedProducts {
  mLocatorErpId: number;
  productIdToErpMap: Map<string, number>;
}

interface IdempotencyContext {
  cacheKey: string;
  lockKey: string;
  token: string;
}

@Injectable()
export class StockOpnameService {
  private readonly logger = new Logger(StockOpnameService.name);

  private readonly locatorStockCacheTtlSec = 180;
  private readonly recheckLockTtlSec = 60;
  private readonly idempotencyTtlSec = 86_400;
  private readonly idempotencyLockTtlSec = 120;

  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(SasOpnameHeader)
    private readonly headerRepo: Repository<SasOpnameHeader>,
    @InjectRepository(SasOpnameLine)
    private readonly lineRepo: Repository<SasOpnameLine>,
    @InjectRepository(SasUserAccount)
    private readonly userRepo: Repository<SasUserAccount>,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
    @InjectQueue(STOCK_OPNAME_QUEUE)
    private readonly recheckQueue: Queue<RecheckOpnameJobPayload>,
    private readonly idempiereService: IdempiereService,
  ) {}

  // ============================================================
  // ACTOR USER RESOLUTION (UUID TOKEN -> SasUserAccount -> INT ID)
  // ============================================================

  private async resolveActorUserId(
    authUser: InternalJwtPayload | undefined,
    payloadUserId?: string,
  ): Promise<number | null> {
    const tokenUuid = authUser?.sub?.trim();

    if (tokenUuid && payloadUserId && tokenUuid !== payloadUserId.trim()) {
      throw new ForbiddenException(
        'Payload userId does not match logged-in user UUID',
      );
    }

    const targetUuid = tokenUuid || payloadUserId?.trim();
    if (!targetUuid) {
      return null;
    }

    const userAccount = await this.userRepo.findOne({
      where: { id: targetUuid },
    });

    if (!userAccount || !userAccount.isActive) {
      throw new UnauthorizedException(
        'User account not found or inactive for login token',
      );
    }

    const parsedId = Number(userAccount.idempiereId);
    if (!Number.isSafeInteger(parsedId) || parsedId <= 0) {
      this.logger.warn(
        `Invalid idempiereId (${userAccount.idempiereId}) for user ${userAccount.id}`,
      );
      return null;
    }

    return parsedId;
  }

  // ============================================================
  // RESPONSE MAPPERS (CONSISTENT WITH WAREHOUSE SERVICE)
  // ============================================================

  private toHeaderItemDto(header: SasOpnameHeader) {
    return {
      id: header.id,
      documentNo: header.documentNo?.trim() ?? null,
      opnameDate: header.opnameDate,
      docStatus: header.docStatus.trim(),
      organizationId: header.organizationId,
      warehouseId: header.warehouseId,
      locatorId: header.locatorId,
      firstSync: header.firstSync,
      lastSync: header.lastSync,
      hasStockDrift: Boolean(header.hasStockDrift),
      recheckedAt: header.recheckedAt,
      createdAt: header.createdAt,
      updatedAt: header.updatedAt,
    };
  }

  private toLineItemDto(line: SasOpnameLine) {
    return {
      id: line.id,
      opnameHeaderId: line.opnameHeaderId,
      productId: line.productId,
      stockOnHand: Number(line.stockOnHand),
      snapshotAt: line.snapshotAt,
      stockOpname: Number(line.stockOpname),
      stockVariance: Number(line.stockVariance),
      latestStockOnHand:
        line.latestStockOnHand === null ? null : Number(line.latestStockOnHand),
      stockDrift: Number(line.stockDrift ?? 0),
      reconciledStockRef:
        line.reconciledStockRef === null
          ? null
          : Number(line.reconciledStockRef),
      finalVariance:
        line.finalVariance === null ? null : Number(line.finalVariance),
      statusLine: line.statusLine.trim(),
      recheckStatus: line.recheckStatus.trim(),
      recheckedAt: line.recheckedAt,
      reconcileNote: line.reconcileNote ?? null,
      stocktakeStarttime: line.stocktakeStarttime,
      stocktakeEndtime: line.stocktakeEndtime,
      createdAt: line.createdAt,
      updatedAt: line.updatedAt,
    };
  }

  // ============================================================
  // REDIS HELPERS
  // ============================================================

  private getSubmitIdempotencyKey(scopeId: string, key: string): string {
    return `opname:submit-idem:${scopeId}:${key}`;
  }

  private getSubmitIdempotencyLockKey(scopeId: string, key: string): string {
    return `lock:opname-submit:${scopeId}:${key}`;
  }

  private async releaseRedisLock(lockKey: string, token: string): Promise<void> {
    if (!lockKey || !token) return;
    await this.redis
      .eval(
        `
          if redis.call("GET", KEYS[1]) == ARGV[1] then
            return redis.call("DEL", KEYS[1])
          end
          return 0
        `,
        1,
        lockKey,
        token,
      )
      .catch((error) => {
        this.logger.warn(
          `Failed to release Redis lock ${lockKey}: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      });
  }

  private async acquireSubmitIdempotency(
    scopeId: string,
    key: string,
  ): Promise<IdempotencyContext> {
    const cacheKey = this.getSubmitIdempotencyKey(scopeId, key);
    const lockKey = this.getSubmitIdempotencyLockKey(scopeId, key);
    const token = `${Date.now()}-${Math.random()}`;

    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return { cacheKey, lockKey: '', token: '' };
    }

    const acquired = await this.redis.set(
      lockKey,
      token,
      'EX',
      this.idempotencyLockTtlSec,
      'NX',
    );

    if (!acquired) {
      for (let i = 0; i < 10; i++) {
        await new Promise((resolve) => setTimeout(resolve, 300));
        const retryCached = await this.redis.get(cacheKey);
        if (retryCached) {
          return { cacheKey, lockKey: '', token: '' };
        }
      }

      throw new ConflictException({
        code: 'IDEMPOTENCY_IN_PROGRESS',
        message: 'A request with the same idempotencyKey is already in progress.',
      });
    }

    return { cacheKey, lockKey, token };
  }

  // ============================================================
  // VALIDATION HELPERS
  // ============================================================

  private assertValidFinalVariance(
    value: number | undefined,
    productId: string,
  ): number | undefined {
    if (value === undefined) return undefined;
    if (!Number.isFinite(value)) {
      throw new BadRequestException(
        `Invalid finalVariance for product ${productId}`,
      );
    }
    return value;
  }

  private assertDocumentEditable(header: SasOpnameHeader): void {
    const status = header.docStatus.trim();
    if (
      status === OPNAME_DOC_STATUS.COMPLETED ||
      status === OPNAME_DOC_STATUS.CLOSED
    ) {
      throw new ConflictException({
        code: 'ALREADY_CLOSED',
        message: `Stock opname document is already closed (${status})`,
        opnameHeaderId: header.id,
        docStatus: status,
      });
    }
  }

  private assertValidStock(value: number, field: string): void {
    if (!Number.isFinite(value)) {
      throw new BadRequestException(`${field} must be a valid number`);
    }
  }

  private assertValidRecheckProducts(
    productIds: string[],
    productMap: Map<string, number>,
  ): void {
    const missing = productIds.filter((id) => !productMap.has(id));
    if (missing.length > 0) {
      throw new BadRequestException({
        code: 'PRODUCT_ERP_MAPPING_NOT_FOUND',
        message: 'Some products do not have an iDempiere M_Product_ID mapping.',
        productIds: missing,
      });
    }
  }

  private isUniqueViolation(error: unknown): boolean {
    const err = error as { code?: string; driverError?: { code?: string } };
    return err?.code === '23505' || err?.driverError?.code === '23505';
  }

  private async assertDocumentNoAvailable(
    manager: EntityManager,
    requestedDocNo: string,
    excludeHeaderId?: string,
  ): Promise<void> {
    const qb = manager
      .createQueryBuilder(SasOpnameHeader, 'h')
      .where('h.documentno = :docNo', { docNo: requestedDocNo });

    if (excludeHeaderId) {
      qb.andWhere('h.id != :excludeId', { excludeId: excludeHeaderId });
    }

    const conflict = await qb.getOne();
    if (conflict) {
      throw new ConflictException({
        code: 'DOCUMENT_NO_ALREADY_EXISTS',
        message: `Stock opname documentNo ${requestedDocNo} already exists`,
        opnameHeaderId: conflict.id,
      });
    }
  }


  async getAllOpname(query: StockOpnameQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const includeLines = query.includeLines ?? true;

    // ============================================================
    // 1. HEADER QUERY + FILTER
    // ============================================================

    const qb = this.headerRepo
      .createQueryBuilder('header')
      .select([
        'header.id',
        'header.documentNo',
        'header.opnameDate',
        'header.docStatus',
        'header.organizationId',
        'header.warehouseId',
        'header.locatorId',
        'header.firstSync',
        'header.lastSync',
        'header.hasStockDrift',
        'header.recheckedAt',
        'header.createdAt',
        'header.updatedAt',
      ]);

    if (query.organizationId) {
      qb.andWhere('header.organizationId = :organizationId', {
        organizationId: query.organizationId,
      });
    }

    if (query.warehouseId) {
      qb.andWhere('header.warehouseId = :warehouseId', {
        warehouseId: query.warehouseId,
      });
    }

    if (query.locatorId) {
      qb.andWhere('header.locatorId = :locatorId', {
        locatorId: query.locatorId,
      });
    }

    if (query.docStatus) {
      qb.andWhere('header.docStatus = :docStatus', {
        docStatus: query.docStatus,
      });
    }

    if (query.documentNo?.trim()) {
      qb.andWhere('header.documentNo ILIKE :documentNo', {
        documentNo: `%${query.documentNo.trim()}%`,
      });
    }

    if (query.hasStockDrift !== undefined) {
      qb.andWhere('header.hasStockDrift = :hasStockDrift', {
        hasStockDrift: query.hasStockDrift,
      });
    }

    // ============================================================
    // 2. PAGINATION
    // ============================================================

    qb.orderBy('header.opnameDate', 'DESC')
      .addOrderBy('header.createdAt', 'DESC')
      .skip(skip)
      .take(limit);

    const [headers, total] = await qb.getManyAndCount();

    if (headers.length === 0) {
      return {
        message: 'Stock opname documents fetched successfully',
        data: [],
        meta: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
          hasNextPage: false,
          hasPreviousPage: page > 1,
        },
      };
    }

    const headerIds = headers.map((header) => header.id);

    // ============================================================
    // 3. GET SUMMARY PER HEADER
    // ============================================================

    const summaryRows = await this.lineRepo
      .createQueryBuilder('line')
      .select('line.opnameHeaderId', 'headerId')
      .addSelect('COUNT(line.id)', 'totalLines')
      .addSelect(
        `COUNT(*) FILTER (
          WHERE COALESCE(line.stockDrift, 0) <> 0
        )`,
        'driftedLines',
      )
      .addSelect(
        'COALESCE(SUM(line.stockVariance), 0)',
        'totalVariance',
      )
      .addSelect(
        `COALESCE(
          SUM(
            COALESCE(line.finalVariance, line.stockVariance)
          ), 0
        )`,
        'totalFinalVariance',
      )
      .where('line.opnameHeaderId IN (:...headerIds)', {
        headerIds,
      })
      .groupBy('line.opnameHeaderId')
      .getRawMany<{
        headerId: string;
        totalLines: string;
        driftedLines: string;
        totalVariance: string;
        totalFinalVariance: string;
      }>();

    const summaryMap = new Map(
      summaryRows.map((row) => [
        row.headerId,
        {
          totalLines: Number(row.totalLines),
          driftedLines: Number(row.driftedLines),
          totalVariance: Number(row.totalVariance),
          totalFinalVariance: Number(row.totalFinalVariance),
        },
      ]),
    );

    // ============================================================
    // 4. GET ALL LINES (BATCH, NO N+1)
    // ============================================================

    const linesMap = new Map<string, SasOpnameLine[]>();

    if (includeLines) {
      const lines = await this.lineRepo.find({
        where: headerIds.map((headerId) => ({
          opnameHeaderId: headerId,
        })),
        order: {
          createdAt: 'ASC',
        },
      });

      for (const line of lines) {
        const existing = linesMap.get(line.opnameHeaderId) ?? [];
        existing.push(line);
        linesMap.set(line.opnameHeaderId, existing);
      }
    }

    // ============================================================
    // 5. RESPONSE MAPPING
    // ============================================================

    const data = headers.map((header) => {
      const summary = summaryMap.get(header.id) ?? {
        totalLines: 0,
        driftedLines: 0,
        totalVariance: 0,
        totalFinalVariance: 0,
      };

      return {
        ...this.toHeaderItemDto(header),

        summary,

        ...(includeLines
          ? {
              lines: (linesMap.get(header.id) ?? []).map((line) =>
                this.toLineItemDto(line),
              ),
            }
          : {}),
      };
    });

    return {
      message: 'Stock opname documents fetched successfully',
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  // ============================================================
  // GET DETAIL
  // ============================================================

  async getOpnameDetail(headerId: string) {
    const header = await this.headerRepo.findOne({ where: { id: headerId } });
    if (!header) {
      throw new NotFoundException(`Stock opname document ${headerId} not found`);
    }

    const lines = await this.lineRepo.find({
      where: { opnameHeaderId: headerId },
      order: { createdAt: 'ASC' },
    });

    return {
      message: 'Stock opname document details fetched successfully',
      data: {
        header: this.toHeaderItemDto(header),
        lines: lines.map((line) => this.toLineItemDto(line)),
        summary: {
          totalLines: lines.length,
          driftedLines: lines.filter((l) => Number(l.stockDrift ?? 0) !== 0)
            .length,
          totalVariance: lines.reduce(
            (acc, l) => acc + Number(l.stockVariance ?? 0),
            0,
          ),
          totalFinalVariance: lines.reduce(
            (acc, l) => acc + Number(l.finalVariance ?? l.stockVariance ?? 0),
            0,
          ),
        },
      },
    };
  }

  // ============================================================
  // SUBMIT FINAL (CLOSE-FIRST + BACKGROUND RECHECK QUEUE)
  // ============================================================

  async submitOpnameLines(
    headerId: string | undefined,
    dto: SubmitStockOpnameLinesDto,
    authUser?: InternalJwtPayload,
  ) {
    const actorUserId = await this.resolveActorUserId(authUser, dto.userId);
    const resolvedHeaderId = headerId?.trim() || dto.opnameHeaderId?.trim();

    if (!dto.lines || dto.lines.length === 0) {
      throw new BadRequestException(
        'At least one product must be provided when submitting stock opname',
      );
    }

    const targetStatus = dto.docStatus ?? OPNAME_DOC_STATUS.IN_PROGRESS;
    const allowedStatuses: ReadonlyArray<string> = [
      OPNAME_DOC_STATUS.DRAFT,
      OPNAME_DOC_STATUS.IN_PROGRESS,
      OPNAME_DOC_STATUS.COMPLETED,
    ];
    if (!allowedStatuses.includes(targetStatus)) {
      throw new BadRequestException(
        `Target docStatus ${targetStatus} is not supported`,
      );
    }

    let header: SasOpnameHeader | null = null;
    if (resolvedHeaderId) {
      header = await this.headerRepo.findOne({
        where: { id: resolvedHeaderId },
      });
      if (!header) {
        throw new NotFoundException(
          `Stock opname document ${resolvedHeaderId} not found`,
        );
      }
      this.assertDocumentEditable(header);
    } else if (!dto.warehouseId || !dto.locatorId) {
      throw new BadRequestException(
        'warehouseId and locatorId are required when opnameHeaderId is not provided',
      );
    }

    const idemScope =
      resolvedHeaderId ?? `new:${dto.warehouseId}:${dto.locatorId}`;
    const idemKey = dto.idempotencyKey?.trim();
    let idemContext: IdempotencyContext | null = null;

    if (idemKey) {
      const cacheKey = this.getSubmitIdempotencyKey(idemScope, idemKey);
      const cachedResponse = await this.redis.get(cacheKey);
      if (cachedResponse) {
        return JSON.parse(cachedResponse);
      }

      idemContext = await this.acquireSubmitIdempotency(idemScope, idemKey);
      if (!idemContext.lockKey) {
        const response = await this.redis.get(idemContext.cacheKey);
        if (response) {
          return JSON.parse(response);
        }
        throw new ConflictException({
          code: 'IDEMPOTENCY_IN_PROGRESS',
          message: 'A request with the same idempotencyKey is already in progress.',
        });
      }
    }

    try {
      const dedupedLines = new Map<
        string,
        {
          productId: string;
          stockOpname: number;
          finalVariance?: number;
          stocktakeStarttime: Date | null;
          stocktakeEndtime: Date | null;
        }
      >();

      for (const item of dto.lines) {
        this.assertValidStock(item.stockOpname, 'stockOpname');
        const finalVariance = this.assertValidFinalVariance(
          item.finalVariance,
          item.productId,
        );

        const startTime = item.stocktakeStarttime
          ? new Date(item.stocktakeStarttime)
          : null;
        const endTime = item.stocktakeEndtime
          ? new Date(item.stocktakeEndtime)
          : null;

        if (
          (startTime && !Number.isFinite(startTime.getTime())) ||
          (endTime && !Number.isFinite(endTime.getTime()))
        ) {
          throw new BadRequestException(
            `Invalid stocktake timestamp for product ${item.productId}`,
          );
        }

        if (startTime && endTime && endTime.getTime() < startTime.getTime()) {
          throw new BadRequestException(
            `stocktakeEndtime cannot be earlier than stocktakeStarttime for product ${item.productId}`,
          );
        }

        dedupedLines.set(item.productId, {
          productId: item.productId,
          stockOpname: item.stockOpname,
          finalVariance,
          stocktakeStarttime: startTime,
          stocktakeEndtime: endTime,
        });
      }

      const productIds = Array.from(dedupedLines.keys());
      const organizationId = header?.organizationId ?? dto.organizationId!;
      const warehouseId = header?.warehouseId ?? dto.warehouseId!;
      const locatorId = header?.locatorId ?? dto.locatorId!;
      const requestedDocNo = dto.documentNo?.trim();

      const snapshotRows = await this.dataSource
        .createQueryBuilder()
        .select('snap.product_id', 'productId')
        .addSelect('COALESCE(SUM(snap.qty_on_hand), 0)', 'qtyOnHandSum')
        .addSelect('MAX(snap.snapshot_at)', 'snapshotAt')
        .from(SasInventorySnapshot, 'snap')
        .where('snap.warehouse_id = :warehouseId', { warehouseId })
        .andWhere('snap.locator_id = :locatorId', { locatorId })
        .andWhere('snap.product_id IN (:...productIds)', { productIds })
        .groupBy('snap.product_id')
        .getRawMany<{
          productId: string;
          qtyOnHandSum: string | number;
          snapshotAt: Date | string | null;
        }>();

      const snapshotMap = new Map<string, SnapshotInfo>();
      for (const row of snapshotRows) {
        snapshotMap.set(row.productId, {
          stockOnHand: Number(row.qtyOnHandSum ?? 0),
          snapshotAt: row.snapshotAt ? new Date(row.snapshotAt) : null,
        });
      }

      const now = new Date();
      let finalHeaderId = resolvedHeaderId ?? '';

      const savedLines = await this.dataSource.transaction(async (manager) => {
        let activeHeader: SasOpnameHeader;

        if (resolvedHeaderId) {
          const locked = await manager.findOne(SasOpnameHeader, {
            where: { id: resolvedHeaderId },
            lock: { mode: 'pessimistic_write' },
          });
          if (!locked) {
            throw new NotFoundException(
              `Stock opname document ${resolvedHeaderId} not found`,
            );
          }
          this.assertDocumentEditable(locked);

          if (requestedDocNo && locked.documentNo?.trim() !== requestedDocNo) {
            await this.assertDocumentNoAvailable(
              manager,
              requestedDocNo,
              locked.id,
            );
            locked.documentNo = requestedDocNo;
          }

          activeHeader = locked;
        } else {
          if (requestedDocNo) {
            await this.assertDocumentNoAvailable(manager, requestedDocNo);
          }

          const opnameDate = this.normalizeOpnameDate(dto.opnameDate, now);
          const docNo =
            requestedDocNo ||
            (await this.generateNextDocumentNo(manager, opnameDate));

          try {
            activeHeader = await manager.save(
              SasOpnameHeader,
              manager.create(SasOpnameHeader, {
                documentNo: docNo,
                opnameDate,
                docStatus: OPNAME_DOC_STATUS.DRAFT,
                organizationId,
                warehouseId,
                locatorId,
                firstSync: null,
                lastSync: null,
                hasStockDrift: false,
                recheckedAt: null,
                createdBy: actorUserId,
                updatedBy: actorUserId,
                createdAt: dto.createdAt,
                updatedAt: dto.updatedAt
              }),
            );
          } catch (error) {
            if (this.isUniqueViolation(error)) {
              throw new ConflictException({
                code: 'DOCUMENT_NO_ALREADY_EXISTS',
                message: `Stock opname documentNo ${docNo} already exists`,
              });
            }
            throw error;
          }
        }

        finalHeaderId = activeHeader.id;

        const existingLines = await manager
          .createQueryBuilder(SasOpnameLine, 'line')
          .where('line.opname_header_id = :headerId', {
            headerId: finalHeaderId,
          })
          .andWhere('line.product_id IN (:...productIds)', { productIds })
          .getMany();

        const existingMap = new Map<string, SasOpnameLine>();
        for (const line of existingLines) {
          existingMap.set(line.productId, line);
        }

        const toSave: SasOpnameLine[] = [];

        for (const input of dedupedLines.values()) {
          const existing = existingMap.get(input.productId);
          const snapInfo = snapshotMap.get(input.productId);

          const baselineStock = existing
            ? Number(existing.stockOnHand)
            : (snapInfo?.stockOnHand ?? 0);
          const baselineSnapshotAt = existing
            ? existing.snapshotAt
            : (snapInfo?.snapshotAt ?? now);
          const stockVariance = input.stockOpname - baselineStock;

          if (existing) {
            existing.stockOpname = input.stockOpname;
            existing.stockVariance = stockVariance;
            existing.stocktakeStarttime =
              input.stocktakeStarttime ?? existing.stocktakeStarttime;
            existing.stocktakeEndtime =
              input.stocktakeEndtime ?? existing.stocktakeEndtime;
            existing.finalVariance =
              input.finalVariance ??
              (existing.reconciledStockRef !== null
                ? input.stockOpname - Number(existing.reconciledStockRef)
                : stockVariance);
            existing.statusLine =
              targetStatus === OPNAME_DOC_STATUS.COMPLETED
                ? OPNAME_LINE_STATUS.CLOSED
                : OPNAME_LINE_STATUS.COUNTED;
            existing.recheckStatus = OPNAME_RECHECK_STATUS.PENDING;
            existing.latestStockOnHand = null;
            existing.stockDrift = 0;
            existing.recheckedAt = null;
            if (targetStatus === OPNAME_DOC_STATUS.COMPLETED) {
              existing.reconciledStockRef = baselineStock;
            }
            if (dto.reconcileNote) {
              existing.reconcileNote = dto.reconcileNote;
            }
            existing.updatedBy = actorUserId;
            toSave.push(existing);
          } else {
            toSave.push(
              manager.create(SasOpnameLine, {
                opnameHeaderId: finalHeaderId,
                productId: input.productId,
                stockOnHand: baselineStock,
                snapshotAt: baselineSnapshotAt,
                stockOpname: input.stockOpname,
                stockVariance,
                latestStockOnHand: null,
                stockDrift: 0,
                reconciledStockRef:
                  targetStatus === OPNAME_DOC_STATUS.COMPLETED
                    ? baselineStock
                    : null,
                finalVariance: input.finalVariance ?? stockVariance,
                statusLine:
                  targetStatus === OPNAME_DOC_STATUS.COMPLETED
                    ? OPNAME_LINE_STATUS.CLOSED
                    : OPNAME_LINE_STATUS.COUNTED,
                recheckStatus: OPNAME_RECHECK_STATUS.PENDING,
                recheckedAt: null,
                reconcileNote: dto.reconcileNote ?? null,
                stocktakeStarttime: input.stocktakeStarttime,
                stocktakeEndtime: input.stocktakeEndtime,
                createdBy: actorUserId,
                updatedBy: actorUserId,
                createdAt: dto.createdAt,
                updatedAt: dto.updatedAt
              }),
            );
          }
        }

        const persistedLines = await manager.save(SasOpnameLine, toSave);

        activeHeader.docStatus = targetStatus;
        activeHeader.hasStockDrift = false;
        activeHeader.recheckedAt = null;
        activeHeader.firstSync = activeHeader.firstSync ?? now;
        activeHeader.lastSync = now;
        activeHeader.updatedBy = actorUserId;

        try {
          await manager.save(SasOpnameHeader, activeHeader);
        } catch (error) {
          if (this.isUniqueViolation(error)) {
            throw new ConflictException({
              code: 'DOCUMENT_NO_ALREADY_EXISTS',
              message: `Stock opname documentNo ${activeHeader.documentNo} already exists`,
            });
          }
          throw error;
        }

        return persistedLines;
      });

      if (targetStatus === OPNAME_DOC_STATUS.COMPLETED) {
        await this.enqueueRecheckJob(finalHeaderId, actorUserId);
      }

      const updatedHeader = await this.headerRepo.findOne({
        where: { id: finalHeaderId },
      });

      const response = {
        message:
          targetStatus === OPNAME_DOC_STATUS.COMPLETED
            ? 'Stock opname results saved, document closed, and drift recheck queued'
            : 'Stock opname results saved successfully',
        data: {
          opnameHeaderId: finalHeaderId,
          documentNo: updatedHeader?.documentNo?.trim() ?? null,
          opnameDate: updatedHeader?.opnameDate ?? null,
          docStatus: updatedHeader?.docStatus.trim() ?? targetStatus,
          firstSync: updatedHeader?.firstSync ?? now,
          lastSync: updatedHeader?.lastSync ?? now,
          recheckedAt: updatedHeader?.recheckedAt ?? null,
          hasStockDrift: Boolean(updatedHeader?.hasStockDrift ?? false),
          drifts: [] as LineDriftSummary[],
          processedCount: savedLines.length,
          lines: savedLines.map((line) => this.toLineItemDto(line)),
        },
      };

      if (idemContext?.lockKey) {
        await this.redis.set(
          idemContext.cacheKey,
          JSON.stringify(response),
          'EX',
          this.idempotencyTtlSec,
        );
      }

      return response;
    } finally {
      if (idemContext?.lockKey && idemContext.token) {
        await this.releaseRedisLock(idemContext.lockKey, idemContext.token);
      }
    }
  }

  private async enqueueRecheckJob(
    opnameHeaderId: string,
    userId: number | null,
  ): Promise<void> {
    await this.recheckQueue.add(
      RECHECK_OPNAME_JOB,
      { opnameHeaderId, userId },
      { jobId: `recheck-${opnameHeaderId}` },
    );
  }

  // ============================================================
  // RECHECK STOCK (MANUAL / PRE-CLOSE)
  // ============================================================

  async recheckStock(
    headerId: string,
    payloadUserId: string | undefined,
    authUser?: InternalJwtPayload,
  ) {
    const actorUserId = await this.resolveActorUserId(authUser, payloadUserId);
    const header = await this.headerRepo.findOne({ where: { id: headerId } });
    if (!header) {
      throw new NotFoundException(`Stock opname document ${headerId} not found`);
    }
    this.assertDocumentEditable(header);

    return this.executeRecheck(header, actorUserId, false);
  }

  // ============================================================
  // RECHECK COMPLETED STOCK (WORKER / QUEUE)
  // ============================================================

  async recheckCompletedStock(headerId: string, userId?: number | null) {
    const header = await this.headerRepo.findOne({ where: { id: headerId } });
    if (!header) {
      throw new NotFoundException(`Stock opname document ${headerId} not found`);
    }

    return this.executeRecheck(header, userId ?? null, true);
  }

  private async executeRecheck(
    header: SasOpnameHeader,
    userId: number | null,
    allowCompleted: boolean,
  ) {
    if (!allowCompleted) {
      this.assertDocumentEditable(header);
    }

    const lines = await this.lineRepo.find({
      where: { opnameHeaderId: header.id },
    });
    if (lines.length === 0) {
      throw new BadRequestException(
        'No stock opname lines available to recheck',
      );
    }

    const productIds = lines.map((line) => line.productId);
    const resolved = await this.resolveLocatorAndProducts(
      header.locatorId,
      productIds,
    );
    this.assertValidRecheckProducts(productIds, resolved.productIdToErpMap);

    const productErpIds = Array.from(resolved.productIdToErpMap.values());

    const latestStockByErpProduct =
      await this.getLocatorStockAggregatedFromIdempiere(
        header.warehouseId,
        header.locatorId,
        resolved.mLocatorErpId,
        productErpIds,
      );

    const now = new Date();
    const drifts: LineDriftSummary[] = [];

    for (const line of lines) {
      const mProductId = resolved.productIdToErpMap.get(line.productId)!;
      const latestStock = latestStockByErpProduct.get(mProductId) ?? 0;
      const drift = latestStock - Number(line.stockOnHand);

      line.latestStockOnHand = latestStock;
      line.stockDrift = drift;
      line.recheckedAt = now;
      line.recheckStatus =
        drift === 0
          ? OPNAME_RECHECK_STATUS.MATCH
          : allowCompleted
            ? OPNAME_RECHECK_STATUS.ACCEPTED
            : OPNAME_RECHECK_STATUS.DRIFTED;
      line.updatedBy = userId ?? line.updatedBy;

      if (drift !== 0) {
        drifts.push({
          lineId: line.id,
          productId: line.productId,
          mProductId,
          snapshotStock: Number(line.stockOnHand),
          latestStockOnHand: latestStock,
          stockOpname: Number(line.stockOpname),
          stockVariance: Number(line.stockVariance),
          stockDrift: drift,
        });
      }
    }

    await this.dataSource.transaction(async (manager) => {
      const lockedHeader = await manager.findOne(SasOpnameHeader, {
        where: { id: header.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!lockedHeader) {
        throw new NotFoundException(`Stock opname document ${header.id} not found`);
      }
      if (!allowCompleted) {
        this.assertDocumentEditable(lockedHeader);
      }

      await manager.save(SasOpnameLine, lines);

      lockedHeader.hasStockDrift = drifts.length > 0;
      lockedHeader.recheckedAt = now;
      lockedHeader.lastSync = now;
      lockedHeader.updatedBy = userId ?? lockedHeader.updatedBy;
      await manager.save(SasOpnameHeader, lockedHeader);
    });

    return {
      message:
        drifts.length > 0
          ? 'Recheck completed: stock changes detected in iDempiere since snapshot'
          : 'Recheck completed: no stock changes detected in iDempiere since snapshot',
      data: {
        opnameHeaderId: header.id,
        mLocatorId: resolved.mLocatorErpId,
        recheckedAt: now,
        checkedLines: lines.length,
        hasStockDrift: drifts.length > 0,
        drifts,
      },
    };
  }

  // ============================================================
  // RESOLVE LOCATOR & PRODUCT MAPPING
  // ============================================================

  private async resolveLocatorAndProducts(
    locatorUuid: string,
    productUuids: string[],
  ): Promise<ResolvedProducts> {
    const locatorRow = await this.dataSource
      .createQueryBuilder()
      .select('loc.idempiere_id', 'mLocatorErpId')
      .from('sas.locators', 'loc')
      .where('loc.id = :locatorUuid', { locatorUuid })
      .getRawOne<{ mLocatorErpId: string | number | null }>();

    const mLocatorErpId = Number(locatorRow?.mLocatorErpId ?? 0);
    if (!Number.isInteger(mLocatorErpId) || mLocatorErpId <= 0) {
      throw new BadRequestException(
        `Locator ${locatorUuid} does not have a valid idempiere_id`,
      );
    }

    const productIdToErpMap = new Map<string, number>();
    if (productUuids.length > 0) {
      const productRows = await this.dataSource
        .createQueryBuilder()
        .select('prod.id', 'id')
        .addSelect('prod.idempiere_id', 'mProductErpId')
        .from('sas.products', 'prod')
        .where('prod.id IN (:...productUuids)', { productUuids })
        .getRawMany<{ id: string; mProductErpId: string | number | null }>();

      for (const row of productRows) {
        const erpId = Number(row.mProductErpId ?? 0);
        if (Number.isInteger(erpId) && erpId > 0) {
          productIdToErpMap.set(row.id, erpId);
        }
      }
    }

    return { mLocatorErpId, productIdToErpMap };
  }

  // ============================================================
  // GET STOCK FROM IDEMPIERE (BATCH PER LOCATOR + PRODUCTS)
  // ============================================================

  private async getLocatorStockAggregatedFromIdempiere(
    warehouseUuid: string,
    locatorUuid: string,
    mLocatorErpId: number,
    productErpIds: number[],
  ): Promise<Map<number, number>> {
    const sortedIds = [...new Set(productErpIds)]
      .filter((id) => Number.isInteger(id) && id > 0)
      .sort((a, b) => a - b);

    if (sortedIds.length === 0) {
      return new Map<number, number>();
    }

    const scopeHash = createHash('sha256')
      .update(sortedIds.join(','))
      .digest('hex')
      .slice(0, 16);

    const cacheKey = `opname:idempiere-locator-stock:${mLocatorErpId}:${scopeHash}`;
    const lockKey = `lock:opname-recheck:${warehouseUuid}:${locatorUuid}:${scopeHash}`;

    const getCachedStock = async (): Promise<Map<number, number> | null> => {
      const cachedJson = await this.redis.get(cacheKey);
      if (!cachedJson) return null;

      try {
        const parsed = JSON.parse(cachedJson) as Record<string, number>;
        const result = new Map<number, number>();

        for (const [key, value] of Object.entries(parsed)) {
          const productId = Number(key);
          const qty = Number(value);
          if (
            Number.isInteger(productId) &&
            productId > 0 &&
            Number.isFinite(qty)
          ) {
            result.set(productId, qty);
          }
        }
        return result;
      } catch {
        this.logger.warn(`Invalid Redis stock cache for locator ${mLocatorErpId}`);
        await this.redis.del(cacheKey);
        return null;
      }
    };

    const cachedStock = await getCachedStock();
    if (cachedStock !== null) {
      return cachedStock;
    }

    const lockToken = `${Date.now()}-${Math.random()}`;
    const acquired = await this.redis.set(
      lockKey,
      lockToken,
      'EX',
      this.recheckLockTtlSec,
      'NX',
    );

    if (!acquired) {
      for (let attempt = 0; attempt < 10; attempt++) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        const retryCached = await getCachedStock();
        if (retryCached !== null) {
          return retryCached;
        }
      }

      throw new ConflictException({
        code: 'RECHECK_IN_PROGRESS',
        message: `iDempiere stock check for locator ${mLocatorErpId} is already in progress`,
      });
    }

    try {
      const rawRecords =
        await this.idempiereService.getStorageOnHandByLocatorAndProductIds(
          mLocatorErpId,
          sortedIds,
          25,
        );

      const aggMap = new Map<number, number>();
      for (const rec of rawRecords ?? []) {
        const productId =
          typeof rec.M_Product_ID === 'object'
            ? Number(rec.M_Product_ID?.id)
            : Number(rec.M_Product_ID);

        if (!Number.isInteger(productId) || productId <= 0) {
          continue;
        }

        const qty = Number(rec.QtyOnHand ?? 0);
        if (!Number.isFinite(qty)) {
          this.logger.warn(`Invalid QtyOnHand for M_Product_ID ${productId}`);
          continue;
        }

        aggMap.set(productId, (aggMap.get(productId) ?? 0) + qty);
      }

      const plainObject: Record<string, number> = {};
      for (const [productId, totalQty] of aggMap.entries()) {
        plainObject[String(productId)] = totalQty;
      }

      await this.redis.set(
        cacheKey,
        JSON.stringify(plainObject),
        'EX',
        this.locatorStockCacheTtlSec,
      );

      return aggMap;
    } catch (error) {
      this.logger.error(
        `Failed to fetch stock for locator ${mLocatorErpId} from iDempiere`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    } finally {
      await this.releaseRedisLock(lockKey, lockToken);
    }
  }

  private normalizeOpnameDate(
    opnameDate: string | Date | undefined,
    fallbackNow: Date,
  ): string {
    if (!opnameDate) {
      return fallbackNow.toISOString().slice(0, 10);
    }

    if (opnameDate instanceof Date) {
      if (!Number.isFinite(opnameDate.getTime())) {
        throw new BadRequestException('Invalid opnameDate');
      }
      return opnameDate.toISOString().slice(0, 10);
    }

    const trimmed = opnameDate.trim();
    const match = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
    if (match) {
      return match[1];
    }

    const parsed = new Date(trimmed);
    if (!Number.isFinite(parsed.getTime())) {
      throw new BadRequestException(`Invalid opnameDate: ${opnameDate}`);
    }
    return parsed.toISOString().slice(0, 10);
  }

  private async generateNextDocumentNo(
    manager: EntityManager,
    opnameDate: string,
  ): Promise<string> {
    const dateCompact = opnameDate.replace(/-/g, '');
    const prefix = `STK-${dateCompact}-`;

    const rows = await manager.query<Array<{ documentno: string }>>(
      `
        SELECT TRIM(documentno) AS documentno
        FROM sas.opname_headers
        WHERE TRIM(documentno) LIKE $1
        ORDER BY LENGTH(TRIM(documentno)) DESC, TRIM(documentno) DESC
        LIMIT 50
      `,
      [`${prefix}%`],
    );

    let maxSeq = 0; // start dari 0002 (1 + 1)
    for (const row of rows) {
      const suffix = row.documentno?.slice(prefix.length) ?? '';
      if (/^\d+$/.test(suffix)) {
        const seq = Number.parseInt(suffix, 10);
        if (seq > maxSeq) {
          maxSeq = seq;
        }
      }
    }

    const nextSeq = String(maxSeq + 1).padStart(4, '0');
    return `${prefix}${nextSeq}`;
  }
}
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import Redis from 'ioredis';
import { SasInventorySnapshot } from '../../../database/entities/sas-inventory-snapshot.entity';
import { SasWarehouse } from '../../../database/entities/sas-warehouse.entity';
import { SasLocator } from '../../../database/entities/sas-locator.entity';
import { SasProduct } from '../../../database/entities/sas-product.entity';
import { IdempiereService } from '../../../idempiere/idempiere.service';
import { IdempiereStorageOnHandRecord } from '../../../idempiere/interfaces/idempiere-response.interface';
import { SUCCESS_MESSAGE } from 'src/common/constants/http-status.constant';
import { InventorySnapshotQueryDto } from './dto/inventory-snapshot-query.dto';
import { SyncInventorySnapshotDto } from './dto/sync-inventory-snapshot.dto';

export interface SnapshotSyncResult {
  entity: string;
  strategy: 'full' | 'incremental';
  total: number;
  created: number;
  updated: number;
  skipped: number;
  failed: number;
  durationMs: number;
  syncedAt: Date;
}

export interface LocatorSyncStatus {
  warehouseId: string;
  locatorId: string;
  snapshotAt: string | null;
  isRunning: boolean;
  lastSyncResult: SnapshotSyncResult | null;
  lastError: string | null;
  updatedAt: string;
}

interface GroupedSnapshot {
  idempiereId: number | null;
  warehouseId: string;
  locatorId: string;
  productId: string;
  uomName: string | null;
  qtyOnHand: number;
  qtyOnHandInUom: number;
  batchNo: string | null;
  dateMaterialPolicy: string | null;
}

@Injectable()
export class InventorySnapshotService {
  private readonly logger = new Logger(InventorySnapshotService.name);
  private readonly productsCacheVersion = 'v2';

  constructor(
    @InjectRepository(SasInventorySnapshot)
    private readonly snapshotRepo: Repository<SasInventorySnapshot>,
    @InjectRepository(SasWarehouse)
    private readonly warehouseRepo: Repository<SasWarehouse>,
    @InjectRepository(SasLocator)
    private readonly locatorRepo: Repository<SasLocator>,
    @InjectRepository(SasProduct)
    private readonly productRepo: Repository<SasProduct>,
    private readonly idempiereService: IdempiereService,
    @Inject('REDIS_CLIENT')
    private readonly redis: Redis,
  ) {}

  private getLockKey(warehouseId: string, locatorId: string): string {
    return `lock:opname-sync:${warehouseId}:${locatorId}`;
  }

  private getSyncStatusKey(warehouseId: string, locatorId: string): string {
    return `opname:sync-status:${warehouseId}:${locatorId}`;
  }

  private getProductsCacheKey(
    warehouseId: string,
    locatorId: string,
    page: number,
    limit: number,
    search: string,
  ): string {
    return `opname:products:${this.productsCacheVersion}:${warehouseId}:${locatorId}:${page}:${limit}:${search || 'all'}`;
  }

  private getProductsCachePattern(warehouseId: string, locatorId: string): string {
    return `opname:products:${this.productsCacheVersion}:${warehouseId}:${locatorId}:*`;
  }

  private async releaseLockIfOwner(
    lockKey: string,
    lockToken: string,
  ): Promise<void> {
    const currentToken = await this.redis.get(lockKey);
    if (currentToken === lockToken) {
      await this.redis.del(lockKey);
    }
  }

  private async setSyncStatus(
    warehouseId: string,
    locatorId: string,
    status: LocatorSyncStatus,
  ): Promise<void> {
    await this.redis.set(
      this.getSyncStatusKey(warehouseId, locatorId),
      JSON.stringify(status),
      'EX',
      86_400,
    );
  }

  async getSyncStatus(warehouseId: string, locatorId: string) {
    const [raw, hasLock] = await Promise.all([
      this.redis.get(this.getSyncStatusKey(warehouseId, locatorId)),
      this.redis.exists(this.getLockKey(warehouseId, locatorId)),
    ]);

    const lockActive = hasLock === 1;
    const fallback: LocatorSyncStatus = {
      warehouseId,
      locatorId,
      snapshotAt: null,
      isRunning: lockActive,
      lastSyncResult: null,
      lastError: null,
      updatedAt: new Date().toISOString(),
    };

    if (!raw) {
      return {
        message: SUCCESS_MESSAGE.FETCH_LIST,
        data: fallback,
      };
    }

    const parsed = JSON.parse(raw) as LocatorSyncStatus;
    return {
      message: SUCCESS_MESSAGE.FETCH_LIST,
      data: {
        ...parsed,
        isRunning: lockActive ? true : parsed.isRunning,
      },
    };
  }

  async syncForOpname(dto: SyncInventorySnapshotDto) {
    const { warehouseId, locatorId } = dto;
    const lockKey = this.getLockKey(warehouseId, locatorId);
    const lockToken = `${Date.now()}-${Math.random()}`;

    const acquired = await this.redis.set(lockKey, lockToken, 'EX', 120, 'NX');
    if (!acquired) {
      throw new ConflictException(
        'Stock opname sync for this locator is already in progress',
      );
    }

    let warehouse: SasWarehouse | null;
    let locator: SasLocator | null;

    try {
      [warehouse, locator] = await Promise.all([
        this.warehouseRepo.findOne({ where: { id: warehouseId } }),
        this.locatorRepo.findOne({ where: { id: locatorId } }),
      ]);

      if (!warehouse) {
        throw new NotFoundException(
          `Warehouse with id ${warehouseId} not found`,
        );
      }

      if (!locator) {
        throw new NotFoundException(`Locator with id ${locatorId} not found`);
      }

      if (locator.warehouseId !== warehouse.id) {
        throw new BadRequestException(
          'Locator tidak termasuk dalam warehouse yang dipilih',
        );
      }

      const locatorErpId = Number(locator.idempiereId);
      if (!Number.isSafeInteger(locatorErpId) || locatorErpId <= 0) {
        throw new BadRequestException(
          `Locator ${locator.id} tidak memiliki idempiereId yang valid`,
        );
      }
    } catch (validationErr) {
      await this.releaseLockIfOwner(lockKey, lockToken).catch(() => undefined);
      throw validationErr;
    }

    const validWarehouse = warehouse;
    const validLocator = locator;
    const locatorErpId = Number(validLocator.idempiereId);

    const startTime = Date.now();
    const snapshotAt = new Date();
    let lastError: string | null = null;

    const syncResult: SnapshotSyncResult = {
      entity: 'InventorySnapshot',
      strategy: 'full',
      total: 0,
      created: 0,
      updated: 0,
      skipped: 0,
      failed: 0,
      durationMs: 0,
      syncedAt: snapshotAt,
    };

    const initialStatus: LocatorSyncStatus = {
      warehouseId: validWarehouse.id,
      locatorId: validLocator.id,
      snapshotAt: snapshotAt.toISOString(),
      isRunning: true,
      lastSyncResult: syncResult,
      lastError: null,
      updatedAt: new Date().toISOString(),
    };

    try {
      await this.setSyncStatus(
        validWarehouse.id,
        validLocator.id,
        initialStatus,
      );
    } catch (statusErr) {
      this.logger.warn(
        `Failed writing initial sync status to Redis wh=${validWarehouse.id} loc=${validLocator.id}: ${
          statusErr instanceof Error ? statusErr.message : String(statusErr)
        }`,
      );
    }

    void (async () => {
      try {
        const records: IdempiereStorageOnHandRecord[] =
          await this.idempiereService.getStorageOnHandByLocatorId(
            locatorErpId,
          );

        const products = await this.productRepo.find({
          select: ['id', 'idempiereId'],
        });
        const productIdMap = new Map<number, string>();
        for (const p of products) {
          if (p.idempiereId !== null && p.idempiereId !== undefined) {
            const erpId = Number(p.idempiereId);
            if (Number.isSafeInteger(erpId) && erpId > 0) {
              productIdMap.set(erpId, p.id);
            }
          }
        }

        const groups = new Map<string, GroupedSnapshot>();

        for (const rec of records) {
          const productErpId = Number(rec.M_Product_ID?.id);
          if (!Number.isSafeInteger(productErpId) || productErpId <= 0) {
            syncResult.skipped++;
            continue;
          }

          const productUuid = productIdMap.get(productErpId);
          if (!productUuid) {
            this.logger.warn(
              `Product ERP ${productErpId} belum ada di sas.products, di-skip`,
            );
            syncResult.skipped++;
            continue;
          }

          const qtyOnHand = Number(rec.QtyOnHand ?? 0);
          const qtyOnHandInUom = Number(
            rec.QtyOnHandInUOM ?? rec.QtyOnHand ?? 0,
          );
          if (
            !Number.isFinite(qtyOnHand) ||
            !Number.isFinite(qtyOnHandInUom)
          ) {
            syncResult.failed++;
            this.logger.warn(
              `Qty tidak valid: productErpId=${productErpId}, locatorErpId=${locatorErpId}`,
            );
            continue;
          }

          const asi = rec.M_AttributeSetInstance_ID as
            | { id?: number | string; identifier?: string }
            | null
            | undefined;

          const rawBatch =
            asi?.identifier?.trim() ||
            (asi?.id !== undefined && asi?.id !== null
              ? String(asi.id)
              : null);

          const batchNo = rawBatch && rawBatch !== '0' ? rawBatch : null;

          const dateMaterialPolicy = rec.DateMaterialPolicy
            ? String(rec.DateMaterialPolicy).slice(0, 10)
            : null;

          const uomObj = (
            rec as unknown as {
              C_UOM_ID?: { identifier?: string; Name?: string };
            }
          ).C_UOM_ID;
          const uomName =
            uomObj?.identifier?.trim() || uomObj?.Name?.trim() || null;

          const groupKey = [
            validWarehouse.id,
            validLocator.id,
            productUuid,
            batchNo ?? '',
            dateMaterialPolicy ?? '1900-01-01',
          ].join('::');

          const existingGroup = groups.get(groupKey);
          if (existingGroup) {
            existingGroup.qtyOnHand += qtyOnHand;
            existingGroup.qtyOnHandInUom += qtyOnHandInUom;
          } else {
            groups.set(groupKey, {
              idempiereId: rec.id ?? null,
              warehouseId: validWarehouse.id,
              locatorId: validLocator.id,
              productId: productUuid,
              uomName,
              qtyOnHand,
              qtyOnHandInUom,
              batchNo,
              dateMaterialPolicy,
            });
          }
        }

        syncResult.total = groups.size;
        this.logger.log(
          `Opname sync prepared wh=${validWarehouse.id} loc=${validLocator.id} (erpLoc=${locatorErpId}) | fetched=${records.length} grouped=${groups.size} skipped=${syncResult.skipped}`,
        );

        const syncedAt = new Date();
        const touchedIds = new Set<string>();

        await this.snapshotRepo.manager.transaction(async (manager) => {
          const repo = manager.getRepository(SasInventorySnapshot);

          for (const group of groups.values()) {
            const existing = await repo
              .createQueryBuilder('s')
              .where('s.warehouse_id = :warehouseId', {
                warehouseId: group.warehouseId,
              })
              .andWhere('s.locator_id = :locatorId', {
                locatorId: group.locatorId,
              })
              .andWhere('s.product_id = :productId', {
                productId: group.productId,
              })
              .andWhere("COALESCE(s.batch_no, '') = :batchNo", {
                batchNo: group.batchNo ?? '',
              })
              .andWhere(
                "COALESCE(s.date_material_policy, DATE '1900-01-01') = :policyDate",
                { policyDate: group.dateMaterialPolicy ?? '1900-01-01' },
              )
              .getOne();

            const payload: Partial<SasInventorySnapshot> = {
              idempiereId: group.idempiereId,
              snapshotAt,
              warehouseId: group.warehouseId,
              locatorId: group.locatorId,
              productId: group.productId,
              uomName: group.uomName,
              qtyOnHand: group.qtyOnHand.toFixed(4),
              qtyOnHandInUom: group.qtyOnHandInUom.toFixed(4),
              batchNo: group.batchNo,
              dateMaterialPolicy: group.dateMaterialPolicy,
              syncedAt,
            };

            if (existing) {
              await repo.update(existing.id, payload);
              touchedIds.add(existing.id);
              syncResult.updated++;
            } else {
              const saved = await repo.save(repo.create(payload));
              touchedIds.add(saved.id);
              syncResult.created++;
            }
          }

          const existingLocatorRows = await repo
            .createQueryBuilder('s')
            .select(['s.id'])
            .where('s.warehouse_id = :warehouseId', {
              warehouseId: validWarehouse.id,
            })
            .andWhere('s.locator_id = :locatorId', {
              locatorId: validLocator.id,
            })
            .getMany();

          const staleIds = existingLocatorRows
            .map((row) => row.id)
            .filter((id) => !touchedIds.has(id));

          if (staleIds.length > 0) {
            await repo
              .createQueryBuilder()
              .update(SasInventorySnapshot)
              .set({
                qtyOnHand: '0.0000',
                qtyOnHandInUom: '0.0000',
                snapshotAt,
                syncedAt,
              })
              .whereInIds(staleIds)
              .execute();
          }
        });

        await this.invalidateLocatorCache(validWarehouse.id, validLocator.id);
        syncResult.syncedAt = syncedAt;

        this.logger.log(
          `Opname snapshot sync selesai wh=${validWarehouse.id} loc=${validLocator.id} | total=${syncResult.total} created=${syncResult.created} updated=${syncResult.updated} skipped=${syncResult.skipped} failed=${syncResult.failed}`,
        );
      } catch (err) {
        syncResult.failed++;
        const message = err instanceof Error ? err.message : String(err);
        lastError = message;
        this.logger.error(
          `Failed opname snapshot sync wh=${validWarehouse.id} loc=${validLocator.id}: ${message}`,
          err instanceof Error ? err.stack : undefined,
        );
      } finally {
        syncResult.durationMs = Date.now() - startTime;

        try {
          await this.setSyncStatus(validWarehouse.id, validLocator.id, {
            warehouseId: validWarehouse.id,
            locatorId: validLocator.id,
            snapshotAt: snapshotAt.toISOString(),
            isRunning: false,
            lastSyncResult: syncResult,
            lastError,
            updatedAt: new Date().toISOString(),
          });
        } catch (statusErr) {
          this.logger.warn(
            `Failed writing final sync status to Redis wh=${validWarehouse.id} loc=${validLocator.id}: ${
              statusErr instanceof Error ? statusErr.message : String(statusErr)
            }`,
          );
        }

        await this.releaseLockIfOwner(lockKey, lockToken).catch(() => undefined);
      }
    })();

    return {
      message: 'Snapshot sync started in background',
      data: initialStatus,
    };
  }

  async getProductsForOpname(query: InventorySnapshotQueryDto) {
    const { warehouseId, locatorId } = query;
    const page = query.page || 1;
    const limit = query.limit || 20;
    const search = (query.search ?? '').trim().toLowerCase();

    const cacheKey = this.getProductsCacheKey(
      warehouseId,
      locatorId,
      page,
      limit,
      search,
    );
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const snapshotAggSubquery = this.productRepo.manager
      .createQueryBuilder()
      .select('snap.product_id', 'product_id')
      .addSelect(
        'COALESCE(TRIM_SCALE(SUM(snap.qty_on_hand)), 0)',
        'qty_on_hand_sum',
      )
      .addSelect(
        'COALESCE(TRIM_SCALE(SUM(snap.qty_on_hand_in_uom)), 0)',
        'qty_on_hand_in_uom_sum',
      )
      .addSelect('MAX(snap.uom_name)', 'uom_name')
      .addSelect('MAX(snap.snapshot_at)', 'snapshot_at')
      .from(SasInventorySnapshot, 'snap')
      .where('snap.warehouse_id = :warehouseId', { warehouseId })
      .andWhere('snap.locator_id = :locatorId', { locatorId })
      .groupBy('snap.product_id');

    const applyFilters = <T extends typeof this.productRepo extends infer R
      ? R extends { createQueryBuilder: (alias: string) => infer Q }
        ? Q
        : never
      : never>(
      qb: T,
    ) => {
      qb.innerJoin(
        `(${snapshotAggSubquery.getQuery()})`,
        'snap_agg',
        'snap_agg.product_id = product.id',
      )
        .setParameters(snapshotAggSubquery.getParameters())
        .where('NOT (product.idempiere_id = :zeroId)', { zeroId: '0' })
        .andWhere('snap_agg.qty_on_hand_sum <> 0');

      if (search) {
        qb.andWhere(
          "(LOWER(product.name) LIKE :q OR LOWER(product.value) LIKE :q OR LOWER(COALESCE(product.sku, '')) LIKE :q)",
          { q: `%${search}%` },
        );
      }
    };

    const qb = this.productRepo
      .createQueryBuilder('product')
      .select([
        'product.id AS "productId"',
        'product.value AS "value"',
        'product.name AS "name"',
        'snap_agg.qty_on_hand_sum::text AS "qtyOnHand"',
        'snap_agg.snapshot_at AS "snapshotAt"',
      ]);
    applyFilters(qb);

    qb.orderBy('product.name', 'ASC')
      .addOrderBy('product.value', 'ASC')
      .offset((page - 1) * limit)
      .limit(limit);

    const countQb = this.productRepo
      .createQueryBuilder('product')
      .select('COUNT(DISTINCT product.id)', 'cnt');
    applyFilters(countQb);

    const [rows, countRaw] = await Promise.all([
      qb.getRawMany(),
      countQb.getRawOne<{ cnt: string }>(),
    ]);
    const total = Number(countRaw?.cnt ?? 0);

    const response = {
      message: SUCCESS_MESSAGE.FETCH_LIST,
      data: rows,
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };

    await this.redis.set(cacheKey, JSON.stringify(response), 'EX', 600);
    return response;
  }

  private async invalidateLocatorCache(warehouseId: string, locatorId: string) {
    const pattern = this.getProductsCachePattern(warehouseId, locatorId);
    let cursor = '0';

    do {
      const [nextCursor, keys] = await this.redis.scan(
        cursor,
        'MATCH',
        pattern,
        'COUNT',
        100,
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        await this.redis.del(...keys);
      }
    } while (cursor !== '0');
  }
}
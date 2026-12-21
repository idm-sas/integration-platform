import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IdempiereService } from '../idempiere.service';
import { SasProduct } from '../../database/entities/sas-product.entity';
import { SasProductCategory } from '../../database/entities/sas-product-category.entity';
import {
  IdempiereProductRecord,
  IdempiereCategoryRecord,
} from '../interfaces/idempiere-response.interface';
import { SyncResult } from '../interfaces/sync-result.interface';
import { BaseSyncService } from './base-sync.service';

@Injectable()
export class ProductCategoriesSyncService extends BaseSyncService {
  protected readonly logger = new Logger(ProductCategoriesSyncService.name);

  constructor(
    @InjectRepository(SasProduct)
    private readonly productRepo: Repository<SasProduct>,
    @InjectRepository(SasProductCategory)
    private readonly categoryRepo: Repository<SasProductCategory>,
    private readonly idempiereService: IdempiereService,
  ) {
    super();
  }

  // ─── Public: dipanggil dari SyncOrchestratorService ──────────────────────────
  async syncCategories(
    strategy: 'full' | 'incremental',
    since?: Date,
  ): Promise<SyncResult> {
    const startTime = Date.now();
    const result = this.createResult('ProductCategory', strategy);

    try {
      if (strategy === 'incremental' && !since) {
        throw new Error(
          'Parameter "since" wajib diisi untuk strategi incremental',
        );
      }

      const records: IdempiereCategoryRecord[] =
        strategy === 'full'
          ? await this.idempiereService.getAllCategories()
          : await this.idempiereService.getUpdatedCategories(since!);

      result.total = records.length;
      this.logger.log(`Syncing ${records.length} categories (${strategy})...`);

      for (const record of records) {
        try {
          if (!record.id) {
            this.logger.warn('Category record has no id, skipping');
            result.skipped++;
            continue;
          }

          const existing = await this.categoryRepo.findOne({
            where: { idempiereId: record.id },
          });

          const payload: Partial<SasProductCategory> = {
            idempiereId: record.id,
            value: record.Value?.trim() || '',
            name: record.Name?.trim() || '',
            description: record.Description?.trim() || null,
            isActive: this.toBoolean(record.IsActive),
            createdAt: new Date(record.Created) || new Date(),
            updatedAt: new Date(record.Updated) || new Date(),
            syncedAt: new Date(),
          };

          if (existing) {
            const hasChange =
              existing.value !== payload.value ||
              existing.name !== payload.name ||
              (existing.description ?? null) !== payload.description ||
              existing.isActive !== payload.isActive;

            if (hasChange) {
              const { createdAt: _ignoredCreatedAt, ...updatePayload } =
                payload;
              await this.categoryRepo.update(existing.id, {
                ...updatePayload,
                syncedAt: new Date(),
              });
              result.updated++;
            } else {
              result.skipped++;
            }
          } else {
            const created = this.categoryRepo.create(payload);
            await this.categoryRepo.save(created);
            result.created++;
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          this.logger.error(`Failed category id=${record.id}: ${message}`);
          result.failed++;
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      result.error = message;
      this.logger.error('Category sync error', message);
    }

    result.durationMs = Date.now() - startTime;
    this.logResult(result);
    return result;
  }

  async syncProducts(
    strategy: 'full' | 'incremental',
    since?: Date,
  ): Promise<SyncResult> {
    const startTime = Date.now();
    const result = this.createResult('Product', strategy);

    try {
      if (strategy === 'incremental' && !since) {
        throw new Error(
          'Parameter "since" wajib diisi untuk strategi incremental',
        );
      }

      const records: IdempiereProductRecord[] =
        strategy === 'full'
          ? await this.idempiereService.getAllProducts()
          : await this.idempiereService.getUpdatedProducts(since!);

      result.total = records.length;
      this.logger.log(`Syncing ${records.length} products (${strategy})...`);

      for (const record of records) {
        try {
          if (!record.id) {
            this.logger.warn('Product record has no id, skipping');
            result.skipped++;
            continue;
          }

          const categoryIdempiereId = record.M_Product_Category_ID?.id;
          this.logger.debug(
            `Processing product id=${record.id}, categoryIdempiereId=${categoryIdempiereId}`,
          );

          if (!categoryIdempiereId) {
            this.logger.warn(`Product id=${record.id} has no category, skipping`);
            result.skipped++;
            continue;
          }

          const category = await this.categoryRepo.findOne({
            where: { idempiereId: categoryIdempiereId },
          });

          if (!category) {
            this.logger.warn(
              `Category idempiereId=${categoryIdempiereId} not in MiddleDB, skipping product id=${record.id}`,
            );
            result.skipped++;
            continue;
          }

          const existing = await this.productRepo.findOne({
            where: { idempiereId: record.id },
            relations: ['category'],
          });

          const resolveGroup = (
            group?: { id: string; identifier?: string } | string | null,
          ): string | null => {
            if (!group) return null;
            if (typeof group === 'string') return group.trim() || null;
            return group.identifier?.trim() || group.id?.trim() || null;
          };

          const payload: Partial<SasProduct> = {
            idempiereId: record.id,
            value: record.Value?.trim() || '',
            name: record.Name?.trim() || '',
            description: record.Description?.trim() || null,
            productCategoriesId: category.id,
            sku: record.SKU?.trim() || null,
            isActive: this.toBoolean(record.IsActive),
            discontinued: this.toBoolean(record.Discontinued ?? false),
            isFlushout: this.toBoolean(record.IsFlushout ?? false),
            isBom: this.toBoolean(record.IsBOM ?? false),
            isVerified: this.toBoolean(record.IsVerified ?? false),
            group1: resolveGroup(record.Group1),
            group2: resolveGroup(record.Group2),
            group3: resolveGroup(record.Group3),
            group4: resolveGroup(record.Group4),
            group5: resolveGroup(record.Group5),
            createdAt: new Date(record.Created) || new Date(),
            updatedAt: new Date(record.Updated) || new Date(),
            syncedAt: new Date(),
          };

          if (existing) {
            const hasChange =
              existing.productCategoriesId !== payload.productCategoriesId ||
              existing.value !== payload.value ||
              existing.name !== payload.name ||
              (existing.description ?? null) !== payload.description ||
              (existing.sku ?? null) !== payload.sku ||
              existing.isActive !== payload.isActive ||
              existing.discontinued !== payload.discontinued ||
              existing.isFlushout !== payload.isFlushout ||
              existing.isBom !== payload.isBom ||
              existing.isVerified !== payload.isVerified ||
              (existing.group1 ?? null) !== payload.group1 ||
              (existing.group2 ?? null) !== payload.group2 ||
              (existing.group3 ?? null) !== payload.group3 ||
              (existing.group4 ?? null) !== payload.group4 ||
              (existing.group5 ?? null) !== payload.group5;

            if (hasChange) {
              const { createdAt: _ignoredCreatedAt, ...updatePayload } =
                payload;
              await this.productRepo.update(existing.id, {
                ...updatePayload,
                productCategoriesId: category.id,
                syncedAt: new Date(),
              });
              result.updated++;
            } else {
              result.skipped++;
            }
          } else {
            const created = this.productRepo.create({
              ...payload,
              productCategoriesId: category.id,
            });
            await this.productRepo.save(created);
            result.created++;
          }
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          this.logger.error(`Failed product id=${record.id}: ${message}`);
          result.failed++;
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      result.error = message;
      this.logger.error('Product sync error', message);
    }

    result.durationMs = Date.now() - startTime;
    this.logResult(result);
    return result;
  }
}
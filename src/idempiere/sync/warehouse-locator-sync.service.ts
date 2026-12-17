import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IdempiereService } from '../idempiere.service';
import { SasWarehouse } from '../../database/entities/sas-warehouse.entity';
import { SasLocator } from '../../database/entities/sas-locator.entity';
import { IdempiereWarehouseRecord } from '../interfaces/warehouse.interface';
import { IdempiereLocatorRecord } from '../interfaces/locator.interface';
import { SyncResult } from '../interfaces/sync-result.interface';
import { BaseSyncService } from './base-sync.service';
import { SasOrganization } from 'src/database/entities/sas-organizations.entity';

@Injectable()
export class WarehouseLocatorSyncService extends BaseSyncService {
  protected readonly logger = new Logger(WarehouseLocatorSyncService.name);

  constructor(
    @InjectRepository(SasWarehouse)
    private readonly warehouseRepo: Repository<SasWarehouse>,
    @InjectRepository(SasLocator)
    private readonly locatorRepo: Repository<SasLocator>,
    @InjectRepository(SasOrganization)
    private readonly organizationRepo: Repository<SasOrganization>,
    private readonly idempiereService: IdempiereService,
  ) {
    super();
  }

  // ─── Public: dipanggil dari SyncOrchestratorService ──────────────────────────
  async syncWarehouses(
    strategy: 'full' | 'incremental',
    since?: Date,
  ): Promise<SyncResult> {
    const startTime = Date.now();
    const result = this.createResult('Warehouse', strategy);

    try {
      if (strategy === 'incremental' && !since) {
        throw new Error('Parameter "since" wajib diisi untuk strategi incremental');
      }

      const records: IdempiereWarehouseRecord[] =
        strategy === 'full'
          ? await this.idempiereService.getAllWarehouses()
          : await this.idempiereService.getUpdatedWarehouses(since!);

      result.total = records.length;
      this.logger.log(`Syncing ${records.length} warehouses (${strategy})...`);

      for (const record of records) {
        try {
          const organizationIdempiereId = String(record.AD_Org_ID?.id);
          this.logger.debug(`Processing warehouse id=${record.id}, organizationIdempiereId=${organizationIdempiereId}`);
          if (!organizationIdempiereId) {
            this.logger.warn(`Organization id=${organizationIdempiereId} has no organization, skipping`);
            result.skipped++;
            continue;
          }
          
          const organization = await this.organizationRepo.findOne({
            where: { idempiereId: organizationIdempiereId },
          });

          if (!organization) {
            this.logger.warn(
              `Organization idempiereId=${organizationIdempiereId} not in MiddleDB, skipping locator id=${record.id}`,
            );
            result.skipped++;
            continue;
          }

          const existing = await this.warehouseRepo.findOne({
            where: { idempiereId: record.id },
            relations: ['organization'],
          });

          const payload: Partial<SasWarehouse> = {
            idempiereId: record.id,
            organizationId: organization.id,
            value: record.Value?.trim() || '',
            name: record.Name?.trim() || '',
            description: record.Description ?? null,
            isActive: this.toBoolean(record.IsActive),
            isInTransit: this.toBoolean(record.IsInTransit),
            isDisallowNegativeInv: this.toBoolean(record.IsDisallowNegativeInv),
            createdAt: new Date(record.Created) || new Date(),
            updatedAt: new Date(record.Updated) || new Date(),
            syncedAt: new Date(),
          };

          if (existing) {
            const hasChange =
              existing.organizationId !== payload.organizationId ||
              existing.value !== payload.value ||
              existing.name !== payload.name ||
              (existing.description ?? null) !== payload.description ||
              existing.isActive !== payload.isActive ||
              existing.isInTransit !== payload.isInTransit ||
              existing.isDisallowNegativeInv !== payload.isDisallowNegativeInv;

            if (hasChange) {
              const { createdAt: _ignoredCreatedAt, ...updatePayload } = payload;
              await this.warehouseRepo.update(existing.id, {
                ...updatePayload,
                organizationId: organization.id,
                syncedAt: new Date(),
              });
              result.updated++;
            } else {
              result.skipped++;
            }
          } else {
            const created = this.warehouseRepo.create({
              ...payload,
              organizationId: organization.id,
            });
            await this.warehouseRepo.save(created);
            result.created++;
          }
        } catch (err) {
          const message =
            err instanceof Error ? err.message : String(err);
          this.logger.error(`Failed warehouse id=${record.id}: ${message}`);
          result.failed++;
        }
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      result.error = message;
      this.logger.error('Warehouse sync error', message);
    }

    result.durationMs = Date.now() - startTime;
    this.logResult(result);
    return result;
  }

  async syncLocators(
    strategy: 'full' | 'incremental',
    since?: Date,
  ): Promise<SyncResult> {
    const startTime = Date.now();
    const result = this.createResult('Locator', strategy);

    try {
      const records: IdempiereLocatorRecord[] =
        strategy === 'full'
          ? await this.idempiereService.getAllLocators()
          : await this.idempiereService.getUpdatedLocators(since!);

      result.total = records.length;
      this.logger.log(`Syncing ${records.length} locators (${strategy})...`);

      for (const record of records) {
        try {
          const warehouseIdempiereId = record.M_Warehouse_ID?.id;
          if (!warehouseIdempiereId) {
            this.logger.warn(`Locator id=${record.id} has no warehouse, skipping`);
            result.skipped++;
            continue;
          }

          const warehouse = await this.warehouseRepo.findOne({
            where: { idempiereId: warehouseIdempiereId },
          });

          if (!warehouse) {
            this.logger.warn(
              `Warehouse idempiereId=${warehouseIdempiereId} not in MiddleDB, skipping locator id=${record.id}`,
            );
            result.skipped++;
            continue;
          }

          const existing = await this.locatorRepo.findOne({
            where: { idempiereId: record.id },
          });

          const data: Partial<SasLocator> = {
            idempiereId: record.id,
            warehouseId: warehouse.id,
            value: record.Value || '',
            aisle: record.X || null,
            bin: record.Y || null,
            level: record.Z || null,
            priorityNo: record.PriorityNo || 0,
            isActive: this.toBoolean(record.IsActive),
            isDefault: this.toBoolean(record.IsDefault),
            createdAt: new Date(record.Created) || new Date(),
            updatedAt: new Date(record.Updated) || new Date(),
            syncedAt: new Date(),
          };

          if (existing) {
            const hasChange = existing.updatedAt < data.updatedAt;

            if (hasChange) {
              await this.locatorRepo.update(existing.id, data);
              result.updated++;
            } else {
              result.skipped++;
            }
          } else {
            await this.locatorRepo.save(data);
            result.created++;
          }
        } catch (err) {
          this.logger.error(`Failed locator id=${record.id}: ${err.message}`);
          result.failed++;
        }
      }
    } catch (err) {
      result.error = err.message;
      this.logger.error('Locator sync error', err.message);
    }

    result.durationMs = Date.now() - startTime;
    this.logResult(result);
    return result;
  }
}

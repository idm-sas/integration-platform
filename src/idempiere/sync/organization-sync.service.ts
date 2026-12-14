import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IdempiereService } from '../idempiere.service';
import { SyncResult } from '../interfaces/sync-result.interface';
import { BaseSyncService } from './base-sync.service';
import { SasOrganization } from '../../database/entities/sas-organizations.entity';
import { IdempiereOrganizationRecord } from '../interfaces/organization.interface';

@Injectable()
export class OrganizationSyncService extends BaseSyncService {
  protected readonly logger = new Logger(OrganizationSyncService.name);

  constructor(
    @InjectRepository(SasOrganization)
    private readonly organizationRepo: Repository<SasOrganization>,
    private readonly idempiereService: IdempiereService,
  ) {
    super();
  }

  async syncOrganizations(
    strategy: 'full' | 'incremental',
    since?: Date,
  ): Promise<SyncResult> {
    const startTime = Date.now();
    const result = this.createResult('Organization', strategy);

    try {
      const records: IdempiereOrganizationRecord[] =
        strategy === 'full'
          ? await this.idempiereService.getAllOrganizations()
          : await this.idempiereService.getUpdatedOrganizations(since!);

      result.total = records.length;
      this.logger.log(`Syncing ${records.length} organizations (${strategy})...`);

      for (const record of records) {
        try {
          const existing = await this.organizationRepo.findOne({
            where: { idempiereId: String(record.id) },
          });

          const data: Partial<SasOrganization> = {
            idempiereId: String(record.id),
            value: record.Value || null,
            name: record.Name || null,
            description: record.Description || null,
            isActive: this.toBoolean(record.IsActive),
            isSummary: this.toBoolean(record.IsSummary),
            isOrgTrxDim: this.toBoolean(record.IsOrgTrxDim),
            createdAt: new Date(record.Created) || new Date(),
            updatedAt: new Date(record.Updated) || new Date(),
            syncedAt: new Date(),
          };

          if (existing) {
            const hasChange = existing.updatedAt < data.updatedAt;

            if (hasChange) {
              await this.organizationRepo.update(existing.id, data);
              result.updated++;
            } else {
              result.skipped++;
            }
          } else {
            await this.organizationRepo.save(data);
            result.created++;
          }
        } catch (err) {
          this.logger.error(`Failed organization id=${record.id}: ${err.message}`);
          result.failed++;
        }
      }
    } catch (err) {
      result.error = err.message;
      this.logger.error('Organization sync error', err.message);
    }

    result.durationMs = Date.now() - startTime;
    this.logResult(result);
    return result;
  }
}

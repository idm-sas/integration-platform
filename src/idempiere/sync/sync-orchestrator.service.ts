import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { ProductSyncService } from './product-sync.service';
import { SalesmanSyncService } from './salesman-sync.service';
import { RetailersSyncService } from './retailers-sync.service';
import { SyncResult, SyncStatus } from '../interfaces/sync-result.interface';
import { WarehouseSyncService } from './warehouse-sync.service';
import { InventoryStockSyncService } from './inventory-stock-sync.service';
import { SecondarySalesSyncService } from './secondary-sales-sync.service';
import { StockAdjustmentSyncService } from './stock-adjustment-sync.service';
import { StockTransferSyncService } from './stock-transfer-sync.service';
import { PrimaryInvoicesSyncService } from './primary-invoices-sync.service';
import { UserSyncService } from './user-sync.service';
import { OrganizationSyncService } from './organization-sync.service';
import { WarehouseLocatorSyncService } from './warehouse-locator-sync.service';
import { ProductCategoriesSyncService } from './product-categories-sync.service';

@Injectable()
export class SyncOrchestratorService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SyncOrchestratorService.name);

  private syncStatus: SyncStatus = {
    lastFullSync: null,
    lastIncrementalSync: null,
    lastSyncResult: null,
    isRunning: false,
  };

  constructor(
    private readonly productSyncService: ProductSyncService,
    private readonly salesmanSyncService: SalesmanSyncService,
    private readonly retailerSyncService: RetailersSyncService,
    private readonly warehouseSyncService: WarehouseSyncService,
    private readonly inventoryStockSyncService: InventoryStockSyncService,
    private readonly secondarySalesSyncService: SecondarySalesSyncService,
    private readonly stockAdjustmentSyncService: StockAdjustmentSyncService,
    private readonly stockTransferSyncService: StockTransferSyncService,
    private readonly primaryInvoicesSyncService: PrimaryInvoicesSyncService,
    private readonly userSyncService: UserSyncService,
    private readonly organizationSyncService: OrganizationSyncService,
    private readonly productCategoriesSyncService: ProductCategoriesSyncService,
    private readonly warehouseLocatorSyncService: WarehouseLocatorSyncService,
  ) {}

  // ─── Bootstrap ───────────────────────────────────────────────────────────────

  async onApplicationBootstrap() {
    const hasData = await this.productSyncService.hasExistingData();

    if (!hasData) {
      this.logger.log('🚀 No existing data — running initial FULL sync...');
      setTimeout(() => {
        this.runFullSync().catch((err) =>
          this.logger.error('Initial full sync failed', err),
        );
      }, 3000);
    } else {
      this.logger.log('✅ Existing data found — incremental sync will handle updates');
      this.syncStatus.lastFullSync = await this.productSyncService.getLastSyncedAt();
    }
  }

  // ─── Status ──────────────────────────────────────────────────────────────────

  getStatus(): SyncStatus {
    return this.syncStatus;
  }

  // ─── Scheduled: Incremental tiap jam 6 Jakart ────────────────────────────────────

  @Cron('0 0 6 * * *', {
  name: 'incremental-sync',
  timeZone: 'Asia/Jakarta',
})
  async scheduledIncrementalSync() {
    if (!this.syncStatus.lastFullSync) {
      this.logger.warn('Incremental skipped — waiting for full sync first');
      return;
    }

    if (this.syncStatus.isRunning) {
      this.logger.warn('Incremental skipped — another sync is running');
      return;
    }

    this.logger.log('⏰ Scheduled INCREMENTAL sync triggered');
    await this.runIncrementalSync();
  }

  // ─── Full Sync ────────────────────────────────────────────────────────────────

  async runFullSync(): Promise<SyncResult[]> {
    if (this.syncStatus.isRunning) {
      this.logger.warn('Full sync skipped — another sync is running');
      return [];
    }

    this.syncStatus.isRunning = true;
    this.logger.log('🔄 Starting FULL sync...');
    const results: SyncResult[] = [];

    try {
      // Todo : Add sync service to orchestrator internal 
      results.push(await this.userSyncService.syncUsers('full'));
      results.push(await this.organizationSyncService.syncOrganizations('full'));
      results.push(await this.warehouseLocatorSyncService.syncWarehouses('full'));
      results.push(await this.warehouseLocatorSyncService.syncLocators('full'));
      results.push(await this.productCategoriesSyncService.syncCategories('full'));
      results.push(await this.productCategoriesSyncService.syncProducts('full'));
      
      // Todo : Add sync service to orchestrator external
      results.push(await this.productSyncService.syncCategories('full'));
      results.push(await this.salesmanSyncService.syncSalesmen('full'));
      results.push(await this.warehouseSyncService.syncWarehouses('full'));
      results.push(await this.warehouseSyncService.syncLocators('full'));
      results.push(await this.retailerSyncService.syncRetailers('full'));
      results.push(await this.retailerSyncService.syncRetailerRules('full'));
      results.push(await this.productSyncService.syncProducts('full'));
      results.push(await this.productSyncService.syncPrices('full'));
      results.push(await this.inventoryStockSyncService.syncInventoryStocks('full'));
      results.push(await this.secondarySalesSyncService.syncSecondarySales('full'));
      results.push(await this.stockAdjustmentSyncService.syncStockAdjustments('full'));
      results.push(await this.stockTransferSyncService.syncStockTransfers('full'));
      results.push(await this.primaryInvoicesSyncService.syncPrimaryInvoices('full'));

      this.syncStatus.lastFullSync = new Date();

      const totalCreated = results.reduce((s, r) => s + r.created, 0);
      const totalUpdated = results.reduce((s, r) => s + r.updated, 0);
      const totalFailed  = results.reduce((s, r) => s + r.failed, 0);

      this.logger.log(
        `✅ Full sync complete | +${totalCreated} created | ~${totalUpdated} updated | ✗${totalFailed} failed`,
      );
    } catch (err) {
      this.logger.error('Full sync failed', err);
    } finally {
      this.syncStatus.isRunning = false;
      this.syncStatus.lastSyncResult = results[results.length - 1] ?? null;
    }

    return results;
  }

  // ─── Incremental Sync ─────────────────────────────────────────────────────────

  async runIncrementalSync(): Promise<SyncResult[]> {
    if (this.syncStatus.isRunning) {
      this.logger.warn('Incremental sync skipped — another sync is running');
      return [];
    }

    const since =
      this.syncStatus.lastIncrementalSync ??
      this.syncStatus.lastFullSync ??
      new Date(Date.now() - 60 * 60 * 1000);

    this.syncStatus.isRunning = true;
    this.logger.log(`🔄 Starting INCREMENTAL sync since ${since.toISOString()}...`);
    const results: SyncResult[] = [];

    try {
      // Todo : Add sync service to orchestrator internal 
      results.push(await this.userSyncService.syncUsers('incremental', since));
      results.push(await this.organizationSyncService.syncOrganizations('incremental', since));
      results.push(await this.warehouseLocatorSyncService.syncWarehouses('incremental', since));
      results.push(await this.warehouseLocatorSyncService.syncLocators('incremental', since));
      results.push(await this.productCategoriesSyncService.syncCategories('incremental', since));
      results.push(await this.productCategoriesSyncService.syncProducts('incremental', since));

      // Todo : Add sync service to orchestrator external
      results.push(await this.productSyncService.syncCategories('incremental', since));
      results.push(await this.salesmanSyncService.syncSalesmen('incremental', since));
      results.push(await this.warehouseSyncService.syncWarehouses('incremental', since));
      results.push(await this.warehouseSyncService.syncLocators('incremental', since)); 
      results.push(await this.retailerSyncService.syncRetailers('incremental', since));
      results.push(await this.retailerSyncService.syncRetailerRules('incremental', since));
      results.push(await this.productSyncService.syncProducts('incremental', since));
      results.push(await this.productSyncService.syncPrices('incremental', since));
      results.push(await this.inventoryStockSyncService.syncInventoryStocks('incremental', since));
      results.push(await this.secondarySalesSyncService.syncSecondarySales('incremental', since));
      results.push(await this.stockAdjustmentSyncService.syncStockAdjustments('incremental', since));
      results.push(await this.stockTransferSyncService.syncStockTransfers('incremental', since));
      results.push(await this.primaryInvoicesSyncService.syncPrimaryInvoices('incremental', since));
      
      this.syncStatus.lastIncrementalSync = new Date();

      const totalCreated = results.reduce((s, r) => s + r.created, 0);
      const totalUpdated = results.reduce((s, r) => s + r.updated, 0);

      this.logger.log(
        `✅ Incremental sync complete | +${totalCreated} created | ~${totalUpdated} updated`,
      );
    } catch (err) {
      this.logger.error('Incremental sync failed', err);
    } finally {
      this.syncStatus.isRunning = false;
      this.syncStatus.lastSyncResult = results[results.length - 1] ?? null;
    }

    return results;
  }
}

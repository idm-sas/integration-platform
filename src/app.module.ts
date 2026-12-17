import {
  Module, MiddlewareConsumer, NestModule, RequestMethod,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { TypeOrmModule } from '@nestjs/typeorm';

import {
  appConfig, dbConfig, jwtConfig, redisConfig, idempiereConfig, syncConfig,
} from './config/app.config';
import { DatabaseModule } from './database/database.module';
import { AuthModule } from './auth/auth.module';
import { ProductModule } from './modules/product/product.module';
import { ProductCategoryModule } from './modules/product-category/product-category.module';
import { MonitoringModule } from './monitoring/monitoring.module';
import { AuditLogMiddleware } from './middleware/audit-log.middleware';
import { InternalAuditLogMiddleware } from './middleware/internal-audit-log.middleware';
import { RateLimitMiddleware } from './middleware/rate-limit.middleware';
import { ApiAuditLog } from './database/entities/api-audit-log.entity';
import { SasAuditLog } from './database/entities/sas-audit-log.entity';
import { Principal } from './database/entities/principal.entity';
import { IdempiereModule } from './idempiere/idempiere.module';
import { SalesmanModule } from './modules/salesman/salesman.module';
import { RetailerModule } from './modules/retailer/retailer.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { SecondarySalesModule } from './modules/secondary-sales/secondary-sales.module';
import { StockAdjustmentsModule } from './modules/stock-adjustments/stock-adjustments.module';
import { StockTransfersModule } from './modules/stock-transfers/stock-transfers.module';
import { PrimaryInvoicesModule } from './modules/primary-invoices/primary-invoices.module';
import { internalAuthConfig } from './config/internal-auth.config';
import { InternalAuthModule } from './modules/internal-auth/internal-auth.module';
import { OrganizationModule } from './modules/internal/organization/organization.module';
import { WarehouseModule } from './modules/internal/warehouse/warehouse.module';
import { SasProductCategoryModule } from './modules/internal/product-category/product-category.module';
import { SasProductModule } from './modules/internal/product/product.module';
import { InventorySnapshotModule } from './modules/internal/inventory-snapshot/inventory-snapshot.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig, dbConfig, jwtConfig, redisConfig, idempiereConfig, syncConfig, internalAuthConfig],
    }),
    ScheduleModule.forRoot(),
    DatabaseModule,

    // Entity untuk middleware: eksternal (api_audit_logs) dan internal (sas.audit_log)
    TypeOrmModule.forFeature([ApiAuditLog, Principal, SasAuditLog]),

    AuthModule,
    ProductModule,
    ProductCategoryModule,
    MonitoringModule,
    IdempiereModule,
    SalesmanModule,
    RetailerModule,
    InventoryModule,
    SecondarySalesModule,
    StockAdjustmentsModule,
    StockTransfersModule,
    PrimaryInvoicesModule,
    InternalAuthModule,
    OrganizationModule,
    WarehouseModule,
    SasProductCategoryModule,
    SasProductModule,
    InventorySnapshotModule,
  ],
  providers: [AuditLogMiddleware, InternalAuditLogMiddleware, RateLimitMiddleware],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(AuditLogMiddleware)
      .forRoutes({ path: 'api/{*path}', method: RequestMethod.ALL })
    consumer
      .apply(InternalAuditLogMiddleware)
      .forRoutes({ path: 'internal/{*path}', method: RequestMethod.ALL });
  }
}
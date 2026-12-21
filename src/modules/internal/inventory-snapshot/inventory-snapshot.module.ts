import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import Redis from 'ioredis';
import { SasInventorySnapshot } from '../../../database/entities/sas-inventory-snapshot.entity';
import { SasWarehouse } from '../../../database/entities/sas-warehouse.entity';
import { SasLocator } from '../../../database/entities/sas-locator.entity';
import { SasProduct } from '../../../database/entities/sas-product.entity';
import { IdempiereModule } from '../../../idempiere/idempiere.module';
import { InventorySnapshotController } from './inventory-snapshot.controller';
import { InventorySnapshotService } from './inventory-snapshot.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SasInventorySnapshot,
      SasWarehouse,
      SasLocator,
      SasProduct,
    ]),
    IdempiereModule,
  ],
  controllers: [InventorySnapshotController],
  providers: [
    {
      provide: 'REDIS_CLIENT',
      useFactory: () => {
        const password = process.env.REDIS_PASSWORD?.trim();
        return new Redis({
          host: process.env.REDIS_HOST?.trim() || 'localhost',
          port: Number(process.env.REDIS_PORT || 6379),
          password: password ? password : undefined,
        });
      },
    },
    InventorySnapshotService,
  ],
  exports: [InventorySnapshotService],
})
export class InventorySnapshotModule {}
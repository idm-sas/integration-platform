import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import Redis from 'ioredis';

import { StockOpnameController } from './stock-opname.controller';
import {
  REDIS_CLIENT,
  StockOpnameService,
} from './stock-opname.service';
import { StockOpnameRecheckProcessor } from './stock-opname.recheck.processor';
import { STOCK_OPNAME_QUEUE } from './stock-opname.queue';
import { SasOpnameHeader } from '../../../database/entities/sas-opname-header.entity';
import { SasOpnameLine } from '../../../database/entities/sas-opname-line.entity';
import { IdempiereModule } from '../../../idempiere/idempiere.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([SasOpnameHeader, SasOpnameLine]),
    BullModule.registerQueue({
      name: STOCK_OPNAME_QUEUE,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 1000,
      },
    }),
    IdempiereModule,
  ],
  controllers: [StockOpnameController],
  providers: [
    {
      provide: REDIS_CLIENT,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url =
          config.get<string>('redis.url') ?? config.get<string>('REDIS_URL');
        if (url) {
          return new Redis(url, { maxRetriesPerRequest: null });
        }

        const redisPassword =
          (config.get<string>('redis.password') ??
            config.get<string>('REDIS_PASSWORD')) ||
          undefined;

        return new Redis({
          host:
            config.get<string>('redis.host') ??
            config.get<string>('REDIS_HOST') ??
            '127.0.0.1',
          port: Number(
            config.get<number>('redis.port') ??
              config.get<number>('REDIS_PORT') ??
              6379,
          ),
          password: redisPassword,
          maxRetriesPerRequest: null,
        });
      },
    },
    StockOpnameService,
    StockOpnameRecheckProcessor,
  ],
  exports: [StockOpnameService],
})
export class StockOpnameModule {}
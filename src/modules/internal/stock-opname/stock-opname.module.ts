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
import { SasUserAccount } from '../../../database/entities/sas-user-account.entity';
import { IdempiereModule } from '../../../idempiere/idempiere.module';
import { InternalAuthModule } from '../../internal-auth/internal-auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SasOpnameHeader,
      SasOpnameLine,
      SasUserAccount,
    ]),
    BullModule.registerQueue({
      name: STOCK_OPNAME_QUEUE,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: 500,
        removeOnFail: 1000,
      },
    }),
    InternalAuthModule,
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

        const redisDb = Number(
          config.get<number>('redis.db') ??
            config.get<number>('REDIS_DB') ??
            0,
        );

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
          db: Number.isFinite(redisDb) ? redisDb : 0,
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
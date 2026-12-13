import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { InternalAuthController } from './internal-auth.controller';
import { InternalAuthService } from './internal-auth.service';
import { InternalJwtGuard } from './internal-jwt.guard';
import { IdempiereModule } from '../../idempiere/idempiere.module';
import { SasUserAccount } from '../../database/entities/sas-user-account.entity';
import { SasUserContext } from '../../database/entities/sas-user-context.entity';
import { SasUserSession } from '../../database/entities/sas-user-session.entity';
import { SasLoginHistory } from '../../database/entities/sas-login-history.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([SasUserAccount, SasUserContext, SasUserSession, SasLoginHistory]),
    IdempiereModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('internalAuth.jwtSecret');
        if (!secret || secret.length < 32) {
          throw new Error('INTERNAL_JWT_SECRET wajib diisi (minimal 32 karakter)');
        }
        if (secret === config.get<string>('jwt.secret')) {
          throw new Error('INTERNAL_JWT_SECRET harus berbeda dari JWT_SECRET');
        }
        return { secret };
      },
    }),
  ],
  controllers: [InternalAuthController],
  providers: [InternalAuthService, InternalJwtGuard],
  exports: [InternalAuthService, InternalJwtGuard],
})
export class InternalAuthModule {}

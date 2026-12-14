import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SasOrganization } from '../../../database/entities/sas-organizations.entity';
import { InternalAuthModule } from '../../internal-auth/internal-auth.module';
import { OrganizationController } from './organization.controller';
import { OrganizationService } from './organization.service';

@Module({
  imports: [TypeOrmModule.forFeature([SasOrganization]),
    InternalAuthModule,],
  controllers: [OrganizationController],
  providers: [OrganizationService],
})
export class OrganizationModule {}

import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { SasOrganization } from '../../../database/entities/sas-organizations.entity';
import { SUCCESS_MESSAGE } from 'src/common/constants/http-status.constant';
import { OrganizationQueryDto } from './dto/organization-query.dto';

@Injectable()
export class OrganizationService {
  constructor(
    @InjectRepository(SasOrganization)
    private readonly organizationRepo: Repository<SasOrganization>,
  ) {}

  async findAll(query: OrganizationQueryDto) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(10000, Math.max(1, Number(query.limit) || 20));

    const qb = this.organizationRepo
      .createQueryBuilder('organization')
      .where('organization.idempiereId != :zeroId', { zeroId: 0 });

    this.applyFilters(qb, query);

    qb.orderBy('organization.name', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [organizations, total] = await qb.getManyAndCount();

    return {
      message: SUCCESS_MESSAGE.FETCH_LIST,
      data: organizations.map((org) => this.toDto(org)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const organization = await this.organizationRepo.findOne({
      where: { id },
    });

    if (!organization) {
      throw new NotFoundException(`Organization with id "${id}" not found`);
    }

    return {
      message: SUCCESS_MESSAGE.FETCH ?? SUCCESS_MESSAGE.FETCH_LIST,
      data: this.toDto(organization),
    };
  }

  private applyFilters(
    qb: SelectQueryBuilder<SasOrganization>,
    query: OrganizationQueryDto,
  ) {
    const trimmedValue = query.value?.trim();
    if (trimmedValue) {
      qb.andWhere('organization.value ILIKE :value', {
        value: `%${trimmedValue}%`,
      });
    }

    const trimmedName = query.name?.trim();
    if (trimmedName) {
      qb.andWhere('organization.name ILIKE :name', {
        name: `%${trimmedName}%`,
      });
    }

    if (typeof query.isActive === 'boolean') {
      qb.andWhere('organization.isActive = :isActive', {
        isActive: query.isActive,
      });
    }

    if (typeof query.isSummary === 'boolean') {
      qb.andWhere('organization.isSummary = :isSummary', {
        isSummary: query.isSummary,
      });
    }

    if (typeof query.isOrgTrxDim === 'boolean') {
      qb.andWhere('organization.isOrgTrxDim = :isOrgTrxDim', {
        isOrgTrxDim: query.isOrgTrxDim,
      });
    }
  }

  private toDto(org: SasOrganization) {
    return {
      id: org.id,
      value: org.value,
      name: org.name,
      description: org.description,
      isActive: org.isActive,
      isSummary: org.isSummary,
      isOrgTrxDim: org.isOrgTrxDim,
      createdAt: org.createdAt,
      updatedAt: org.updatedAt,
      syncedAt: org.syncedAt,
    };
  }
}
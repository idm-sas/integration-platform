import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { SasOrganization } from '../../../database/entities/sas-organizations.entity';
import { SUCCESS_MESSAGE } from 'src/common/constants/http-status.constant';
import { OrganizationQueryDto } from './dto/organization-query.dto';

@Injectable()
export class OrganizationService {
    constructor(
        @InjectRepository(SasOrganization)
        private organizationRepo: Repository<SasOrganization>,
    ) {}

    async findAll(query: OrganizationQueryDto) {
        const page = query.page || 1;
        const limit = query.limit || 20;

        const qb = this.organizationRepo
            .createQueryBuilder('organization')
            .where('NOT (organization.idempiere_id = :zeroId)', { zeroId: '0' });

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

    private applyFilters(
        qb: SelectQueryBuilder<SasOrganization>,
        query: OrganizationQueryDto,
    ) {
        if (query.value?.trim()) {
            qb.andWhere('organization.value ILIKE :value', {
                value: `%${query.value.trim()}%`,
            });
        }

        if (query.name?.trim()) {
            qb.andWhere('organization.name ILIKE :name', {
                name: `%${query.name.trim()}%`,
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
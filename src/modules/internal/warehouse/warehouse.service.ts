import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { SasWarehouse } from '../../../database/entities/sas-warehouse.entity';
import { SasLocator } from '../../../database/entities/sas-locator.entity';
import { SUCCESS_MESSAGE } from 'src/common/constants/http-status.constant';
import { WarehouseQueryDto } from './dto/warehouse-query.dto';
import { LocatorItemDto, WarehouseResponseDto } from './dto/warehouse-response.dto';

@Injectable()
export class WarehouseService {
  constructor(
    @InjectRepository(SasWarehouse)
    private warehouseRepo: Repository<SasWarehouse>,
  ) {}

  async findAll(query: WarehouseQueryDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;

    const qb = this.warehouseRepo
      .createQueryBuilder('warehouse')
      .leftJoinAndSelect(
        'warehouse.locators',
        'locator',
        'NOT (locator.idempiere_id = :zeroId)',
        { zeroId: '0' },
      )
      .where('NOT (warehouse.idempiere_id = :zeroId)', { zeroId: '0' });

    this.applyFilters(qb, query);

    qb.orderBy('warehouse.name', 'ASC')
      .addOrderBy('locator.priorityNo', 'ASC')
      .addOrderBy('locator.value', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [warehouses, total] = await qb.getManyAndCount();

    return {
      message: SUCCESS_MESSAGE.FETCH_LIST,
      data: warehouses.map((wh) => this.toDto(wh)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const warehouse = await this.warehouseRepo
      .createQueryBuilder('warehouse')
      .leftJoinAndSelect(
        'warehouse.locators',
        'locator',
        'NOT (locator.idempiere_id = :zeroId)',
        { zeroId: '0' },
      )
      .where('warehouse.id = :id', { id })
      .orderBy('locator.priorityNo', 'ASC')
      .addOrderBy('locator.value', 'ASC')
      .getOne();

    if (!warehouse) {
      throw new NotFoundException(`Warehouse with id ${id} not found`);
    }

    return {
      message: SUCCESS_MESSAGE.FETCH ?? SUCCESS_MESSAGE.FETCH_LIST,
      data: this.toDto(warehouse),
    };
  }

  private applyFilters(
    qb: SelectQueryBuilder<SasWarehouse>,
    query: WarehouseQueryDto,
  ) {
    if (query.organizationId) {
      qb.andWhere('warehouse.organizationId = :organizationId', {
        organizationId: query.organizationId,
      });
    }

    // if (query.value?.trim()) {
    //   qb.andWhere('warehouse.value ILIKE :value', {
    //     value: `%${query.value.trim()}%`,
    //   });
    // }

    // if (query.name?.trim()) {
    //   qb.andWhere('warehouse.name ILIKE :name', {
    //     name: `%${query.name.trim()}%`,
    //   });
    // }

    // if (typeof query.isActive === 'boolean') {
    //   qb.andWhere('warehouse.isActive = :isActive', {
    //     isActive: query.isActive,
    //   });
    // }

    // if (typeof query.isInTransit === 'boolean') {
    //   qb.andWhere('warehouse.isInTransit = :isInTransit', {
    //     isInTransit: query.isInTransit,
    //   });
    // }

    // if (typeof query.isDisallowNegativeInv === 'boolean') {
    //   qb.andWhere('warehouse.isDisallowNegativeInv = :isDisallowNegativeInv', {
    //     isDisallowNegativeInv: query.isDisallowNegativeInv,
    //   });
    // }
  }

  private toLocatorDto(loc: SasLocator): LocatorItemDto {
    return {
      id: loc.id,
      warehouseId: loc.warehouseId,
      value: loc.value,
      aisle: loc.aisle,
      bin: loc.bin,
      level: loc.level,
      priorityNo: loc.priorityNo,
      isActive: loc.isActive,
      isDefault: loc.isDefault,
      createdAt: loc.createdAt,
      updatedAt: loc.updatedAt,
      syncedAt: loc.syncedAt,
    };
  }

  private toDto(wh: SasWarehouse): WarehouseResponseDto {
    return {
      id: wh.id,
      value: wh.value,
      name: wh.name,
      description: wh.description,
      organizationId: wh.organizationId,
      isActive: wh.isActive,
      isInTransit: wh.isInTransit,
      isDisallowNegativeInv: wh.isDisallowNegativeInv,
      locators: (wh.locators ?? []).map((loc) => this.toLocatorDto(loc)),
      createdAt: wh.createdAt,
      updatedAt: wh.updatedAt,
      syncedAt: wh.syncedAt,
    };
  }
}
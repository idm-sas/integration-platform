import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { SasProductCategory } from '../../../database/entities/sas-product-category.entity';
import { SUCCESS_MESSAGE } from 'src/common/constants/http-status.constant';
import { ProductCategoryQueryDto } from './dto/product-category-query.dto';
import { ProductCategoryResponseDto } from './dto/product-category-response.dto';

@Injectable()
export class ProductCategoryService {
  constructor(
    @InjectRepository(SasProductCategory)
    private readonly categoryRepo: Repository<SasProductCategory>,
  ) {}

  async findAll(query: ProductCategoryQueryDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;

    const qb = this.categoryRepo
      .createQueryBuilder('category')
      .where('NOT (category.idempiere_id = :zeroId)', { zeroId: '0' });

    this.applyFilters(qb, query);

    qb.orderBy('category.name', 'ASC')
      .addOrderBy('category.value', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [categories, total] = await qb.getManyAndCount();

    return {
      message: SUCCESS_MESSAGE.FETCH_LIST,
      data: categories.map((cat) => this.toDto(cat)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const category = await this.categoryRepo
      .createQueryBuilder('category')
      .where('category.id = :id', { id })
      .getOne();

    if (!category) {
      throw new NotFoundException(`Product category with id ${id} not found`);
    }

    return {
      message: SUCCESS_MESSAGE.FETCH ?? SUCCESS_MESSAGE.FETCH_LIST,
      data: this.toDto(category),
    };
  }

  private applyFilters(
    qb: SelectQueryBuilder<SasProductCategory>,
    query: ProductCategoryQueryDto,
  ) {
    if (query.value?.trim()) {
      qb.andWhere('category.value ILIKE :value', {
        value: `%${query.value.trim()}%`,
      });
    }

    if (query.name?.trim()) {
      qb.andWhere('category.name ILIKE :name', {
        name: `%${query.name.trim()}%`,
      });
    }

    if (typeof query.isActive === 'boolean') {
      qb.andWhere('category.isActive = :isActive', {
        isActive: query.isActive,
      });
    }
  }

  private toDto(cat: SasProductCategory): ProductCategoryResponseDto {
    return {
      id: cat.id,
      value: cat.value,
      name: cat.name,
      description: cat.description,
      isActive: cat.isActive,
      createdAt: cat.createdAt,
      updatedAt: cat.updatedAt,
      syncedAt: cat.syncedAt,
    };
  }
}
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, SelectQueryBuilder } from 'typeorm';
import { SasProduct } from '../../../database/entities/sas-product.entity';
import { SUCCESS_MESSAGE } from 'src/common/constants/http-status.constant';
import { ProductQueryDto } from './dto/product-query.dto';
import {
  ProductCategorySummaryDto,
  ProductResponseDto,
} from './dto/product-response.dto';

@Injectable()
export class ProductService {
  private readonly logger = new Logger(ProductService.name);

  constructor(
    @InjectRepository(SasProduct)
    private readonly productRepo: Repository<SasProduct>,
  ) {}

  async findAll(query: ProductQueryDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;

    const qb = this.productRepo
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .where('NOT (product.idempiere_id = :zeroId)', { zeroId: '0' });

    this.applyFilters(qb, query);

    qb.orderBy('product.name', 'ASC')
      .addOrderBy('product.value', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    const [products, total] = await qb.getManyAndCount();

    return {
      message: SUCCESS_MESSAGE.FETCH_LIST,
      data: products.map((product) => this.toDto(product)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string) {
    const product = await this.productRepo
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .where('product.id = :id', { id })
      .getOne();

    if (!product) {
      throw new NotFoundException(`Product with id ${id} not found`);
    }

    return {
      message: SUCCESS_MESSAGE.FETCH ?? SUCCESS_MESSAGE.FETCH_LIST,
      data: this.toDto(product),
    };
  }

  private applyFilters(
    qb: SelectQueryBuilder<SasProduct>,
    query: ProductQueryDto,
  ) {
    if (query.productCategoriesId) {
      qb.andWhere('product.productCategoriesId = :productCategoriesId', {
        productCategoriesId: query.productCategoriesId,
      });
    }

    if (query.value?.trim()) {
      qb.andWhere('product.value ILIKE :value', {
        value: `%${query.value.trim()}%`,
      });
    }

    if (query.name?.trim()) {
      qb.andWhere('product.name ILIKE :name', {
        name: `%${query.name.trim()}%`,
      });
    }

    if (query.sku?.trim()) {
      qb.andWhere('product.sku ILIKE :sku', {
        sku: `%${query.sku.trim()}%`,
      });
    }

    if (query.group1?.trim()) {
      qb.andWhere('product.group1 ILIKE :group1', {
        group1: `%${query.group1.trim()}%`,
      });
    }

    if (query.group2?.trim()) {
      qb.andWhere('product.group2 ILIKE :group2', {
        group2: `%${query.group2.trim()}%`,
      });
    }

    if (query.group3?.trim()) {
      qb.andWhere('product.group3 ILIKE :group3', {
        group3: `%${query.group3.trim()}%`,
      });
    }

    if (query.group4?.trim()) {
      qb.andWhere('product.group4 ILIKE :group4', {
        group4: `%${query.group4.trim()}%`,
      });
    }

    if (query.group5?.trim()) {
      qb.andWhere('product.group5 ILIKE :group5', {
        group5: `%${query.group5.trim()}%`,
      });
    }

    if (typeof query.isActive === 'boolean') {
      qb.andWhere('product.isActive = :isActive', {
        isActive: query.isActive,
      });
    }

    if (typeof query.discontinued === 'boolean') {
      qb.andWhere('product.discontinued = :discontinued', {
        discontinued: query.discontinued,
      });
    }

    if (typeof query.isFlushout === 'boolean') {
      qb.andWhere('product.isFlushout = :isFlushout', {
        isFlushout: query.isFlushout,
      });
    }

    if (typeof query.isBom === 'boolean') {
      qb.andWhere('product.isBom = :isBom', {
        isBom: query.isBom,
      });
    }

    if (typeof query.isVerified === 'boolean') {
      qb.andWhere('product.isVerified = :isVerified', {
        isVerified: query.isVerified,
      });
    }
  }

  private toCategorySummaryDto(
    category?: SasProduct['category'] | null,
  ): ProductCategorySummaryDto | null {
    if (!category) return null;
    return {
      id: category.id,
      value: category.value,
      name: category.name,
      isActive: category.isActive,
    };
  }

  private toDto(product: SasProduct): ProductResponseDto {
    return {
      id: product.id,
      value: product.value,
      name: product.name,
      description: product.description,
      productCategoriesId: product.productCategoriesId,
      category: this.toCategorySummaryDto(product.category),
      sku: product.sku,
      isActive: product.isActive,
      discontinued: product.discontinued,
      isFlushout: product.isFlushout,
      isBom: product.isBom,
      isVerified: product.isVerified,
      group1: product.group1,
      group2: product.group2,
      group3: product.group3,
      group4: product.group4,
      group5: product.group5,
      createdAt: product.createdAt,
      updatedAt: product.updatedAt,
      syncedAt: product.syncedAt,
    };
  }
}
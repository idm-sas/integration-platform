import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ProductCategorySummaryDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  value: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  isActive: boolean;
}

export class ProductResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  value: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ nullable: true })
  description?: string | null;

  @ApiProperty()
  productCategoriesId: string;

  @ApiPropertyOptional({ type: ProductCategorySummaryDto, nullable: true })
  category?: ProductCategorySummaryDto | null;

  @ApiPropertyOptional({ nullable: true })
  sku?: string | null;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty({ default: false })
  discontinued: boolean;

  @ApiProperty({ default: false })
  isFlushout: boolean;

  @ApiProperty({ default: false })
  isBom: boolean;

  @ApiProperty({ default: false })
  isVerified: boolean;

  @ApiPropertyOptional({ nullable: true })
  group1?: string | null;

  @ApiPropertyOptional({ nullable: true })
  group2?: string | null;

  @ApiPropertyOptional({ nullable: true })
  group3?: string | null;

  @ApiPropertyOptional({ nullable: true })
  group4?: string | null;

  @ApiPropertyOptional({ nullable: true })
  group5?: string | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional({ nullable: true })
  syncedAt: Date | null;
}

export class PaginatedProductResponseDto {
  @ApiProperty({ type: [ProductResponseDto] })
  data: ProductResponseDto[];

  @ApiProperty()
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
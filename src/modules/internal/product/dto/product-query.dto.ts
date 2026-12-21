import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';
import { toBoolean } from 'src/common/transformers/to-boolean.transformer';

export class ProductQueryDto {
  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  productCategoriesId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  value?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sku?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  group1?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  group2?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  group3?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  group4?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  group5?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @toBoolean()
  @IsBoolean()
  isActive?: boolean = true;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @toBoolean()
  @IsBoolean()
  discontinued?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @toBoolean()
  @IsBoolean()
  isFlushout?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @toBoolean()
  @IsBoolean()
  isBom?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @toBoolean()
  @IsBoolean()
  isVerified?: boolean;
}
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
} from 'class-validator';
import { toBoolean } from 'src/common/transformers/to-boolean.transformer';

export class StockOpnameQueryDto {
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
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  locatorId?: string;

  @ApiPropertyOptional({ enum: ['DR', 'IP', 'CO', 'CL'] })
  @IsOptional()
  @IsIn(['DR', 'IP', 'CO', 'CL'])
  docStatus?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  documentNo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @toBoolean()
  @IsBoolean()
  hasStockDrift?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @toBoolean()
  @IsBoolean()
  includeLines?: boolean = true;
}
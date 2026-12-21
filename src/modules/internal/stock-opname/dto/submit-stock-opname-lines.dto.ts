import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { OPNAME_DOC_STATUS } from '../../../../database/entities/sas-opname-header.entity';

export type OpnameDocStatus =
  (typeof OPNAME_DOC_STATUS)[keyof typeof OPNAME_DOC_STATUS];

export class SubmitStockOpnameLineItemDto {
  @ApiProperty({ format: 'uuid', example: '2ecf3aff-eeef-47b0-892a-a96ef239e0b0' })
  @IsUUID()
  productId!: string;

  @ApiProperty({ example: 98, description: 'Hasil hitung fisik di mobile' })
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  stockOpname!: number;

  @ApiPropertyOptional({
    example: -2,
    description: 'Override final variance dari mobile; jika kosong dihitung di server',
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 4 })
  finalVariance?: number;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  @IsOptional()
  @IsISO8601()
  stocktakeStarttime?: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  @IsOptional()
  @IsISO8601()
  stocktakeEndtime?: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  @IsOptional()
  @IsISO8601()
  createdAt?: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  @IsOptional()
  @IsISO8601()
  updatedAt?: string | null;
}

export class SubmitStockOpnameLinesDto {
  @ApiPropertyOptional({ format: 'uuid', description: 'Isi untuk update dokumen yang sudah ada' })
  @IsOptional()
  @IsUUID()
  opnameHeaderId?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  organizationId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Wajib jika opnameHeaderId kosong' })
  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Wajib jika opnameHeaderId kosong' })
  @IsOptional()
  @IsUUID()
  locatorId?: string;

  @ApiPropertyOptional({ example: 'OPN-20261220-1001', maxLength: 64 })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  documentNo?: string;

  @ApiPropertyOptional({ example: '2026-12-20' })
  @IsOptional()
  @IsDateString()
  opnameDate?: string;

  @ApiPropertyOptional({
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;

  @ApiPropertyOptional({
    enum: Object.values(OPNAME_DOC_STATUS),
    description: 'Target status dokumen (intent dari mobile)',
  })
  @IsOptional()
  @IsEnum(OPNAME_DOC_STATUS)
  docStatus?: OpnameDocStatus;

  @ApiPropertyOptional({
    example: true,
    description:
      'Opsional (default true di mode opnamer-close); kirim false jika ingin server menahan dengan 409 saat ada drift',
  })
  @IsOptional()
  @IsBoolean()
  forceClose?: boolean;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reconcileNote?: string;

  @ApiPropertyOptional({ maxLength: 128, description: 'Kunci idempotensi retry offline-first' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  idempotencyKey?: string;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  @IsOptional()
  @IsISO8601()
  createdAt?: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  @IsOptional()
  @IsISO8601()
  updatedAt?: string | null;

  @ApiProperty({ type: [SubmitStockOpnameLineItemDto] })
  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => SubmitStockOpnameLineItemDto)
  lines!: SubmitStockOpnameLineItemDto[];
}
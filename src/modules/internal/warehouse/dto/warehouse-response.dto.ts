import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class LocatorItemDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  warehouseId: string;

  @ApiProperty()
  value: string;

  @ApiPropertyOptional({ nullable: true })
  aisle?: string;

  @ApiPropertyOptional({ nullable: true })
  bin?: string;

  @ApiPropertyOptional({ nullable: true })
  level?: string;

  @ApiProperty({ default: 0 })
  priorityNo: number;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty({ default: false })
  isDefault: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional({ nullable: true })
  syncedAt: Date | null;
}

export class WarehouseResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  value: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional()
  description?: string;

  @ApiProperty()
  organizationId: string;

  @ApiProperty()
  isActive: boolean;

  @ApiProperty({ default: false })
  isInTransit: boolean;

  @ApiProperty({ default: false })
  isDisallowNegativeInv: boolean;

  @ApiProperty({ type: [LocatorItemDto] })
  locators: LocatorItemDto[];

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiPropertyOptional({ nullable: true })
  syncedAt: Date | null;
}

export class PaginatedWarehouseResponseDto {
  @ApiProperty({ type: [WarehouseResponseDto] })
  data: WarehouseResponseDto[];

  @ApiProperty()
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
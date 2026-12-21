import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OpnameProductItemDto {
  @ApiProperty()
  productId: string;

  @ApiProperty()
  value: string;

  @ApiProperty()
  name: string;

  @ApiPropertyOptional({ nullable: true })
  sku?: string | null;

  @ApiPropertyOptional({ nullable: true })
  uomName?: string | null;

  @ApiProperty()
  qtyOnHand: string;

  @ApiProperty()
  qtyOnHandInUom: string;

  @ApiPropertyOptional({ nullable: true })
  batchNo?: string | null;

  @ApiPropertyOptional({ nullable: true })
  dateMaterialPolicy?: string | null;

  @ApiPropertyOptional({ nullable: true })
  snapshotAt?: Date | null;
}

export class PaginatedOpnameProductResponseDto {
  @ApiProperty({ type: [OpnameProductItemDto] })
  data: OpnameProductItemDto[];

  @ApiProperty()
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export class SnapshotSyncResultDto {
  @ApiProperty()
  entity: string;

  @ApiProperty({ enum: ['full', 'incremental'] })
  strategy: 'full' | 'incremental';

  @ApiProperty()
  total: number;

  @ApiProperty()
  created: number;

  @ApiProperty()
  updated: number;

  @ApiProperty()
  skipped: number;

  @ApiProperty()
  failed: number;

  @ApiProperty()
  durationMs: number;

  @ApiProperty()
  syncedAt: Date;
}

export class LocatorSyncStatusResponseDto {
  @ApiProperty()
  warehouseId: string;

  @ApiProperty()
  locatorId: string;

  @ApiPropertyOptional({ nullable: true })
  snapshotAt: string | null;

  @ApiProperty()
  isRunning: boolean;

  @ApiPropertyOptional({ type: SnapshotSyncResultDto, nullable: true })
  lastSyncResult: SnapshotSyncResultDto | null;

  @ApiPropertyOptional({ nullable: true })
  lastError: string | null;

  @ApiProperty()
  updatedAt: string;
}
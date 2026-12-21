import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OpnameLineDriftItemDto {
  @ApiProperty()
  lineId!: string;

  @ApiProperty()
  productId!: string;

  @ApiPropertyOptional({ nullable: true })
  mProductId!: number | null;

  @ApiProperty()
  snapshotStock!: number;

  @ApiProperty()
  latestStockOnHand!: number;

  @ApiProperty()
  stockOpname!: number;

  @ApiProperty()
  stockVariance!: number;

  @ApiProperty()
  stockDrift!: number;
}

export class OpnameHeaderItemDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  documentNo!: string;

  @ApiProperty()
  opnameDate!: string;

  @ApiProperty()
  docStatus!: string;

  @ApiProperty()
  organizationId!: string;
  
  @ApiProperty()
  warehouseId!: string;

  @ApiProperty()
  locatorId!: string;

  @ApiPropertyOptional({ nullable: true })
  firstSync!: Date | null;

  @ApiPropertyOptional({ nullable: true })
  lastSync!: Date | null;

  @ApiProperty({ default: false })
  hasStockDrift!: boolean;

  @ApiPropertyOptional({ nullable: true })
  recheckedAt!: Date | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class OpnameLineItemDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  opnameHeaderId!: string;

  @ApiProperty()
  productId!: string;

  @ApiProperty()
  stockOnHand!: number;

  @ApiPropertyOptional({ nullable: true })
  snapshotAt!: Date | null;

  @ApiProperty()
  stockOpname!: number;

  @ApiProperty()
  stockVariance!: number;

  @ApiPropertyOptional({ nullable: true })
  latestStockOnHand!: number | null;

  @ApiProperty({ default: 0 })
  stockDrift!: number;

  @ApiPropertyOptional({ nullable: true })
  reconciledStockRef!: number | null;

  @ApiPropertyOptional({ nullable: true })
  finalVariance!: number | null;

  @ApiProperty()
  statusLine!: string;

  @ApiProperty()
  recheckStatus!: string;

  @ApiPropertyOptional({ nullable: true })
  recheckedAt!: Date | null;

  @ApiPropertyOptional({ nullable: true })
  reconcileNote!: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  stocktakeStarttime?: string | null;

  @ApiPropertyOptional({ format: 'date-time', nullable: true })
  stocktakeEndtime?: string | null;

  @ApiProperty()
  createdAt!: Date;

  @ApiProperty()
  updatedAt!: Date;
}

export class OpnameSummaryDto {
  @ApiProperty()
  totalLines!: number;

  @ApiProperty()
  driftedLines!: number;

  @ApiProperty()
  totalVariance!: number;

  @ApiProperty()
  totalFinalVariance!: number;
}

export class StockOpnameDetailDataDto {
  @ApiProperty({ type: OpnameHeaderItemDto })
  header!: OpnameHeaderItemDto;

  @ApiProperty({ type: [OpnameLineItemDto] })
  lines!: OpnameLineItemDto[];

  @ApiProperty({ type: OpnameSummaryDto })
  summary!: OpnameSummaryDto;
}

export class StockOpnameDetailResponseDto {
  @ApiProperty()
  message!: string;

  @ApiProperty({ type: StockOpnameDetailDataDto })
  data!: StockOpnameDetailDataDto;
}

export class SubmitStockOpnameDataDto {
  @ApiProperty()
  opnameHeaderId!: string;

  @ApiProperty()
  documentNo!: string;

  @ApiProperty()
  opnameDate!: string;

  @ApiProperty()
  docStatus!: string;

  @ApiPropertyOptional({ nullable: true })
  firstSync!: Date | null;

  @ApiPropertyOptional({ nullable: true })
  lastSync!: Date | string | null;

  @ApiPropertyOptional({ nullable: true })
  recheckedAt!: Date | null;

  @ApiProperty({ default: false })
  hasStockDrift!: boolean;

  @ApiProperty({ type: [OpnameLineDriftItemDto] })
  drifts!: OpnameLineDriftItemDto[];

  @ApiProperty()
  processedCount!: number;

  @ApiProperty({ type: [OpnameLineItemDto] })
  lines!: OpnameLineItemDto[];
}

export class SubmitStockOpnameResponseDto {
  @ApiProperty()
  message!: string;

  @ApiProperty({ type: SubmitStockOpnameDataDto })
  data!: SubmitStockOpnameDataDto;
}

export class RecheckStockOpnameDataDto {
  @ApiProperty()
  opnameHeaderId!: string;

  @ApiProperty()
  mLocatorId!: number;

  @ApiProperty()
  recheckedAt!: Date;

  @ApiProperty()
  checkedLines!: number;

  @ApiProperty({ default: false })
  hasStockDrift!: boolean;

  @ApiProperty({ type: [OpnameLineDriftItemDto] })
  drifts!: OpnameLineDriftItemDto[];
}

export class RecheckStockOpnameResponseDto {
  @ApiProperty()
  message!: string;

  @ApiProperty({ type: RecheckStockOpnameDataDto })
  data!: RecheckStockOpnameDataDto;
}
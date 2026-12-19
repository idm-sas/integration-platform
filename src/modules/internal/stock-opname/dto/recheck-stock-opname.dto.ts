import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsUUID } from 'class-validator';

export class RecheckStockOpnameDto {
  @ApiProperty({
    format: 'uuid',
    example: '2ecf3aff-eeef-47b0-892a-a96ef239e0b0',
    description: 'UUID header dokumen stock opname yang akan dicek',
  })
  @IsUUID()
  opnameHeaderId!: string;

  @ApiPropertyOptional({
    example: 12,
    description: 'ID user internal yang memicu recheck stok',
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userId?: number;
}
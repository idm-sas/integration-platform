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
    format: 'uuid',
    example: '550e8400-e29b-41d4-a716-446655440000',
    description: 'UUID user internal yang memicu recheck stok',
  })
  @IsOptional()
  @IsUUID()
  userId?: string;
}
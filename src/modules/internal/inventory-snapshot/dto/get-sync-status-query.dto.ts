import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class GetSyncStatusQueryDto {
  @ApiProperty({
    example: '49e575aa-8aac-41b8-b963-0fcf7a354bd8',
    description: 'UUID Warehouse',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'warehouseId tidak boleh kosong' })
  @IsUUID('all', { message: 'warehouseId harus berupa UUID yang valid' })
  warehouseId: string;

  @ApiProperty({
    example: '9a45395c-0500-4db2-82b7-237ce900bf6e',
    description: 'UUID Locator',
  })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'locatorId tidak boleh kosong' })
  @IsUUID('all', { message: 'locatorId harus berupa UUID yang valid' })
  locatorId: string;
}
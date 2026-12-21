import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { WarehouseService } from './warehouse.service';
import { WarehouseQueryDto } from './dto/warehouse-query.dto';
import {
  PaginatedWarehouseResponseDto,
  WarehouseResponseDto,
} from './dto/warehouse-response.dto';

@ApiTags('Warehouses')
@Controller('internal/warehouses')
export class WarehouseController {
  constructor(private readonly warehouseService: WarehouseService) {}

  @Get()
  @ApiOkResponse({ type: PaginatedWarehouseResponseDto })
  findAll(@Query() query: WarehouseQueryDto) {
    return this.warehouseService.findAll(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: WarehouseResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.warehouseService.findOne(id);
  }
}
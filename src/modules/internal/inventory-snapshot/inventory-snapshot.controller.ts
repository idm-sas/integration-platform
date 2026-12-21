import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { InventorySnapshotService } from './inventory-snapshot.service';
import { SyncInventorySnapshotDto } from './dto/sync-inventory-snapshot.dto';
import { GetSyncStatusQueryDto } from './dto/get-sync-status-query.dto';
import { InventorySnapshotQueryDto } from './dto/inventory-snapshot-query.dto';
import {
  LocatorSyncStatusResponseDto,
  PaginatedOpnameProductResponseDto,
} from './dto/inventory-snapshot-response.dto';

@ApiTags('Inventory Snapshots')
@Controller('internal/inventory-snapshots')
export class InventorySnapshotController {
  constructor(
    private readonly inventorySnapshotService: InventorySnapshotService,
  ) {}

  @Get()
  @ApiOkResponse({ type: PaginatedOpnameProductResponseDto })
  getProductsForOpname(@Query() query: InventorySnapshotQueryDto) {
    return this.inventorySnapshotService.getProductsForOpname(query);
  }

  @Post('sync')
  @ApiOkResponse({ type: LocatorSyncStatusResponseDto })
  syncForOpname(@Body() dto: SyncInventorySnapshotDto) {
    return this.inventorySnapshotService.syncForOpname(dto);
  }

  @Get('status')
  @ApiOkResponse({ type: LocatorSyncStatusResponseDto })
  getSyncStatus(
    @Query() query: Partial<GetSyncStatusQueryDto>,
    @Body() body?: Partial<GetSyncStatusQueryDto>,
  ) {
    const warehouseId = query?.warehouseId ?? body?.warehouseId;
    const locatorId = query?.locatorId ?? body?.locatorId;

    return this.inventorySnapshotService.getSyncStatus(
      warehouseId as string,
      locatorId as string,
    );
  }  
}
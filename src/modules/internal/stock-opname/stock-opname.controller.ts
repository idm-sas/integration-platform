import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { StockOpnameService } from './stock-opname.service';
import { SubmitStockOpnameLinesDto } from './dto/submit-stock-opname-lines.dto';
import { RecheckStockOpnameDto } from './dto/recheck-stock-opname.dto';
import {
  RecheckStockOpnameResponseDto,
  StockOpnameDetailResponseDto,
  SubmitStockOpnameResponseDto,
} from './dto/stock-opname-response.dto';

@ApiTags('Internal - Stock Opname')
@ApiBearerAuth()
@Controller('internal/stock-opname')
export class StockOpnameController {
  constructor(private readonly stockOpnameService: StockOpnameService) {}

  @Post()
  @ApiOperation({
    summary:
      'Submit final offline-first (create/upsert header & lines, recheck drift, reconcile/close)',
  })
  @ApiBody({ type: SubmitStockOpnameLinesDto })
  @ApiCreatedResponse({
    type: SubmitStockOpnameResponseDto,
    description: 'Hasil hitung opname berhasil disimpan',
  })
  @ApiResponse({
    status: 400,
    description: 'Payload atau state transisi tidak valid',
  })
  @ApiConflictResponse({
    description:
      'Conflict: ALREADY_CLOSED, STOCK_DRIFT_DETECTED, atau IDEMPOTENCY_IN_PROGRESS',
  })
  submitFinal(@Body() dto: SubmitStockOpnameLinesDto) {
    return this.stockOpnameService.submitOpnameLines(dto.opnameHeaderId, dto);
  }

  @Post('recheck')
  @ApiOperation({
    summary:
      'Recheck stok terbaru locator ke iDempiere (dengan cache & lock Redis)',
  })
  @ApiBody({ type: RecheckStockOpnameDto })
  @ApiCreatedResponse({
    type: RecheckStockOpnameResponseDto,
    description: 'Pengecekan drift stok selesai',
  })
  @ApiNotFoundResponse({ description: 'Dokumen opname tidak ditemukan' })
  @ApiConflictResponse({
    description: 'RECHECK_IN_PROGRESS atau ALREADY_CLOSED',
  })
  recheckStock(@Body() dto: RecheckStockOpnameDto) {
    return this.stockOpnameService.recheckStock(dto.opnameHeaderId, dto.userId);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Ambil detail header, lines, dan ringkasan opname',
  })
  @ApiParam({
    name: 'id',
    format: 'uuid',
    description: 'UUID header dokumen stock opname',
  })
  @ApiOkResponse({
    type: StockOpnameDetailResponseDto,
    description: 'Detail dokumen opname berhasil diambil',
  })
  @ApiNotFoundResponse({ description: 'Dokumen opname tidak ditemukan' })
  getOpnameDetail(@Param('id', ParseUUIDPipe) id: string) {
    return this.stockOpnameService.getOpnameDetail(id);
  }
}
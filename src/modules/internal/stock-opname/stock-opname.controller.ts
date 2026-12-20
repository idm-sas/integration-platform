import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
  Query
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
  CurrentInternalUser,
  InternalJwtGuard,
} from '../../internal-auth/internal-jwt.guard';
import { InternalJwtPayload } from '../../internal-auth/internal-auth.service';
import { StockOpnameService } from './stock-opname.service';
import { SubmitStockOpnameLinesDto } from './dto/submit-stock-opname-lines.dto';
import { RecheckStockOpnameDto } from './dto/recheck-stock-opname.dto';
import {
  RecheckStockOpnameResponseDto,
  StockOpnameDetailResponseDto,
  SubmitStockOpnameResponseDto,
} from './dto/stock-opname-response.dto';
import { StockOpnameQueryDto } from './dto/stock-opname-query.dto';

@ApiTags('Stock Opname')
@ApiBearerAuth()
@UseGuards(InternalJwtGuard)
@Controller('internal/stock-opname')
export class StockOpnameController {
  constructor(private readonly stockOpnameService: StockOpnameService) {}

  @Get()
  @ApiOperation({
    summary:
      'Ambil semua dokumen stock opname',
  })
  @ApiOkResponse({
    description: 'Daftar dokumen stock opname berhasil diambil',
  })
  @ApiUnauthorizedResponse({ description: 'Token tidak valid atau sesi berakhir' })
  getAllOpname(@Query() query: StockOpnameQueryDto) {
    return this.stockOpnameService.getAllOpname(query);
  }
  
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
  @ApiUnauthorizedResponse({ description: 'Token tidak valid atau sesi berakhir' })
  @ApiForbiddenResponse({ description: 'Payload userId tidak sesuai token login' })
  @ApiConflictResponse({
    description:
      'Conflict: ALREADY_CLOSED, STOCK_DRIFT_DETECTED, atau IDEMPOTENCY_IN_PROGRESS',
  })
  submitFinal(
    @Body() dto: SubmitStockOpnameLinesDto,
    @CurrentInternalUser() user: InternalJwtPayload,
  ) {
    return this.stockOpnameService.submitOpnameLines(
      dto.opnameHeaderId,
      dto,
      user,
    );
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
  @ApiUnauthorizedResponse({ description: 'Token tidak valid atau sesi berakhir' })
  @ApiForbiddenResponse({ description: 'Payload userId tidak sesuai token login' })
  @ApiNotFoundResponse({ description: 'Dokumen opname tidak ditemukan' })
  @ApiConflictResponse({
    description: 'RECHECK_IN_PROGRESS atau ALREADY_CLOSED',
  })
  recheckStock(
    @Body() dto: RecheckStockOpnameDto,
    @CurrentInternalUser() user: InternalJwtPayload,
  ) {
    return this.stockOpnameService.recheckStock(
      dto.opnameHeaderId,
      dto.userId,
      user,
    );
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
import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ProductCategoryService } from './product-category.service';
import { ProductCategoryQueryDto } from './dto/product-category-query.dto';
import {
  PaginatedProductCategoryResponseDto,
  ProductCategoryResponseDto,
} from './dto/product-category-response.dto';

@ApiTags('Product Categories')
@Controller('internal/product-categories')
export class ProductCategoryController {
  constructor(
    private readonly productCategoryService: ProductCategoryService,
  ) {}

  @Get()
  @ApiOkResponse({ type: PaginatedProductCategoryResponseDto })
  findAll(@Query() query: ProductCategoryQueryDto) {
    return this.productCategoryService.findAll(query);
  }

  @Get(':id')
  @ApiOkResponse({ type: ProductCategoryResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.productCategoryService.findOne(id);
  }
}
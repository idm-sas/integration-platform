import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SasProduct } from '../../../database/entities/sas-product.entity';
import { SasProductCategory } from '../../../database/entities/sas-product-category.entity';
import { ProductController } from './product.controller';
import { ProductService } from './product.service';

@Module({
  imports: [TypeOrmModule.forFeature([SasProduct, SasProductCategory])],
  controllers: [ProductController],
  providers: [ProductService],
  exports: [ProductService],
})
export class SasProductModule {}
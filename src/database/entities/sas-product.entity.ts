import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { SasProductCategory } from './sas-product-category.entity'; // sesuaikan nama file jika berbeda

@Entity({ schema: 'sas', name: 'products' })
@Index('IDX_sas_products_groups', [
  'group1',
  'group2',
  'group3',
  'group4',
  'group5',
])
export class SasProduct {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'idempiere_id', type: 'bigint', unique: true })
  idempiereId: number;

  @Column({ type: 'varchar', unique: true })
  value: string;

  @Index('IDX_sas_products_name')
  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'varchar', nullable: true })
  description: string | null;

  @Index('IDX_sas_products_product_categories_id')
  @Column({ name: 'product_categories_id', type: 'uuid' })
  productCategoriesId: string;

  @ManyToOne(() => SasProductCategory, {
    onDelete: 'RESTRICT',
  })
  @JoinColumn({ name: 'product_categories_id' })
  category?: SasProductCategory;

  @Index('IDX_sas_products_sku')
  @Column({ name: 'sku', type: 'varchar', nullable: true })
  sku: string | null;

  @Index('IDX_sas_products_isactive')
  @Column({ name: 'isactive', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'discontinued', type: 'boolean', default: false })
  discontinued: boolean;

  @Column({ name: 'isflushout', type: 'boolean', default: false })
  isFlushout: boolean;

  @Column({ name: 'isbom', type: 'boolean', default: false })
  isBom: boolean;

  @Column({ name: 'isverified', type: 'boolean', default: false })
  isVerified: boolean;

  @Column({ name: 'group1', type: 'varchar', nullable: true })
  group1: string | null;

  @Column({ name: 'group2', type: 'varchar', nullable: true })
  group2: string | null;

  @Column({ name: 'group3', type: 'varchar', nullable: true })
  group3: string | null;

  @Column({ name: 'group4', type: 'varchar', nullable: true })
  group4: string | null;

  @Column({ name: 'group5', type: 'varchar', nullable: true })
  group5: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true })
  syncedAt: Date | null;
}
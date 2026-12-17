import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  Index,
} from 'typeorm';

@Entity({ schema: 'sas', name: 'product_categories' })
export class SasProductCategory {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'idempiere_id', type: 'bigint', unique: true })
  idempiereId: number;

  @Column({ type: 'varchar', unique: true })
  value: string;

  @Index('IDX_sas_product_categories_name')
  @Column({ type: 'varchar' })
  name: string;

  @Column({ type: 'varchar', nullable: true })
  description: string | null;

  @Index('IDX_sas_product_categories_isactive')
  @Column({ name: 'isactive', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true })
  syncedAt: Date | null;
}
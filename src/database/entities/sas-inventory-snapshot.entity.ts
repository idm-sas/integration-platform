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
import { SasWarehouse } from './sas-warehouse.entity';
import { SasLocator } from './sas-locator.entity';
import { SasProduct } from './sas-product.entity';

@Entity({ schema: 'sas', name: 'inventory_snapshots' })
@Index('IDX_sas_inventory_snapshots_wh_locator', ['warehouseId', 'locatorId'])
@Index('IDX_sas_inventory_snapshots_wh_product', ['warehouseId', 'productId'])
export class SasInventorySnapshot {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'idempiere_id', type: 'bigint', nullable: true })
  idempiereId: number | null;

  @Index('IDX_sas_inventory_snapshots_snapshot_at')
  @Column({ name: 'snapshot_at', type: 'timestamptz' })
  snapshotAt: Date;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId: string;

  @ManyToOne(() => SasWarehouse, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'warehouse_id' })
  warehouse?: SasWarehouse;

  @Index('IDX_sas_inventory_snapshots_locator_id')
  @Column({ name: 'locator_id', type: 'uuid' })
  locatorId: string;

  @ManyToOne(() => SasLocator, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'locator_id' })
  locator?: SasLocator;

  @Index('IDX_sas_inventory_snapshots_product_id')
  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @ManyToOne(() => SasProduct, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'product_id' })
  product?: SasProduct;

  @Column({ name: 'uom_name', type: 'varchar', nullable: true })
  uomName: string | null;

  @Column({
    name: 'qty_on_hand',
    type: 'numeric',
    precision: 18,
    scale: 4,
    default: 0,
  })
  qtyOnHand: string;

  @Column({
    name: 'qty_on_hand_in_uom',
    type: 'numeric',
    precision: 18,
    scale: 4,
    default: 0,
  })
  qtyOnHandInUom: string;

  @Column({ name: 'batch_no', type: 'varchar', nullable: true })
  batchNo: string | null;

  @Column({ name: 'date_material_policy', type: 'date', nullable: true })
  dateMaterialPolicy: string | null;

  @Index('IDX_sas_inventory_snapshots_synced_at')
  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true })
  syncedAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
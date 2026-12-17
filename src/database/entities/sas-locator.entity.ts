import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn,
  ManyToOne, JoinColumn,
} from 'typeorm';
import { SasWarehouse } from './sas-warehouse.entity';

@Entity({ schema: 'sas', name: 'locators' })
export class SasLocator {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'idempiere_id', type: 'bigint' })
  idempiereId: number;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId: string;

  @ManyToOne(() => SasWarehouse, (w) => w.locators)
  @JoinColumn({ name: 'warehouse_id' })
  warehouse: SasWarehouse;

  @Column()
  value: string;

  /** M_Locator.X — Aisle */
  @Column({ nullable: true })
  aisle: string;

  /** M_Locator.Y — Bin */
  @Column({ nullable: true })
  bin: string;

  /** M_Locator.Z — Level */
  @Column({ nullable: true })
  level: string;

  @Column({ name: 'priorityno', default: 0 })
  priorityNo: number;
 
  /** M_Locator.IsActive */
  @Column({ name: 'isactive', default: true })
  isActive: boolean;
  
  /** M_Locator.IsDefault */
  @Column({ name: 'isdefault', default: false })
  isDefault: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true })
  syncedAt: Date;
}

import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { SasOpnameLine } from './sas-opname-line.entity';

export const OPNAME_DOC_STATUS = {
  DRAFT: 'DR',
  IN_PROGRESS: 'IP',
  COMPLETED: 'CO',
  CLOSED: 'CL',
} as const;

export type OpnameDocStatus =
  (typeof OPNAME_DOC_STATUS)[keyof typeof OPNAME_DOC_STATUS];

@Entity({ schema: 'sas', name: 'opname_headers' })
export class SasOpnameHeader {
  @PrimaryGeneratedColumn('uuid', { name: 'id' })
  id: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @Column({ name: 'created_by', type: 'integer', nullable: true })
  createdBy: number | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'updated_by', type: 'integer', nullable: true })
  updatedBy: number | null;

  @Column({ name: 'documentno', type: 'varchar', length: 255, nullable: true })
  documentNo: string | null;

  @Column({ name: 'opnamedate', type: 'date', nullable: true })
  opnameDate: string | null;

  @Column({
    name: 'docstatus',
    type: 'char',
    length: 2,
    default: OPNAME_DOC_STATUS.DRAFT,
  })
  docStatus: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ name: 'warehouse_id', type: 'uuid' })
  warehouseId: string;

  @Column({ name: 'locator_id', type: 'uuid' })
  locatorId: string;

  @Column({ name: 'first_sync', type: 'timestamptz', nullable: true })
  firstSync: Date | null;

  @Column({ name: 'last_sync', type: 'timestamptz', nullable: true })
  lastSync: Date | null;

  @Column({ name: 'has_stock_drift', type: 'boolean', default: false })
  hasStockDrift: boolean;

  @Column({ name: 'rechecked_at', type: 'timestamptz', nullable: true })
  recheckedAt: Date | null;

  @OneToMany(() => SasOpnameLine, (line) => line.header)
  lines?: SasOpnameLine[];
}
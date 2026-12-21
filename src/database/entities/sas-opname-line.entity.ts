import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { SasOpnameHeader } from './sas-opname-header.entity';

export const OPNAME_LINE_STATUS = {
  DRAFT: 'DRAFT',
  COUNTED: 'COUNTED',
  CLOSED: 'CLOSED',
} as const;

export type OpnameLineStatus =
  (typeof OPNAME_LINE_STATUS)[keyof typeof OPNAME_LINE_STATUS];

export const OPNAME_RECHECK_STATUS = {
  PENDING: 'PENDING',
  MATCH: 'MATCH',
  DRIFTED: 'DRIFTED',
  ACCEPTED: 'ACCEPTED',
} as const;

export type OpnameRecheckStatus =
  (typeof OPNAME_RECHECK_STATUS)[keyof typeof OPNAME_RECHECK_STATUS];

@Entity({ schema: 'sas', name: 'opname_lines' })
export class SasOpnameLine {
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

  @Column({ name: 'opname_header_id', type: 'uuid' })
  opnameHeaderId: string;

  @Column({ name: 'product_id', type: 'uuid' })
  productId: string;

  @Column({ name: 'stock_onhand', type: 'integer', default: 0 })
  stockOnHand: number;

  @Column({ name: 'snapshot_at', type: 'timestamptz', nullable: true })
  snapshotAt: Date | null;

  @Column({ name: 'stock_opname', type: 'integer', default: 0 })
  stockOpname: number;

  @Column({ name: 'stock_variance', type: 'integer', default: 0 })
  stockVariance: number;

  @Column({ name: 'latest_stock_onhand', type: 'integer', nullable: true })
  latestStockOnHand: number | null;

  @Column({ name: 'stock_drift', type: 'integer', default: 0 })
  stockDrift: number;

  @Column({ name: 'reconciled_stock_ref', type: 'integer', nullable: true })
  reconciledStockRef: number | null;

  @Column({ name: 'final_variance', type: 'integer', nullable: true })
  finalVariance: number | null;

  @Column({ name: 'status_line', type: 'char', length: 16, default: 'DRAFT' })
  statusLine: string;

  @Column({
    name: 'recheck_status',
    type: 'varchar',
    length: 16,
    default: OPNAME_RECHECK_STATUS.PENDING,
  })
  recheckStatus: string;

  @Column({ name: 'rechecked_at', type: 'timestamptz', nullable: true })
  recheckedAt: Date | null;

  @Column({ name: 'reconcile_note', type: 'varchar', length: 255, nullable: true })
  reconcileNote: string | null;

  @Column({ name: 'stocktake_starttime', type: 'timestamptz', nullable: true })
  stocktakeStarttime: Date | null;

  @Column({ name: 'stocktake_endtime', type: 'timestamptz', nullable: true })
  stocktakeEndtime: Date | null;

  @ManyToOne(() => SasOpnameHeader, (header) => header.lines, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'opname_header_id', referencedColumnName: 'id' })
  header?: SasOpnameHeader;
}
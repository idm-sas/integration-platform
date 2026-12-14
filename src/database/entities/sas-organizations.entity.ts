import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn,
} from 'typeorm';

@Entity({ schema: 'sas', name: 'organizations' })
export class SasOrganization {
  @PrimaryGeneratedColumn('uuid')
  id: string;
  @Column({ name: 'idempiere_id', type: 'bigint' })
  idempiereId: string;
  @Column({ name: 'code', type: 'varchar', length: 100 })
  value: string;
  @Column({ type: 'varchar', length: 255 })
  name: string;
  @Column({ type: 'varchar', length: 255, nullable: true })
  description: string;
  @Column({ name: 'isactive', type: 'boolean', default: true })
  isActive: boolean;
  @Column({ name: 'issummary', type: 'boolean', default: false })
  isSummary: boolean;
  @Column({ name: 'isorgtrxdim', type: 'boolean', default: false })
  isOrgTrxDim: boolean;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true })
  syncedAt: Date | null;
}

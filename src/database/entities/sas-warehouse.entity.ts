import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn, OneToMany,
  ManyToOne, JoinColumn,
} from 'typeorm';
import { SasOrganization } from './sas-organizations.entity';
import { SasLocator } from './sas-locator.entity';

@Entity({ schema: 'sas', name: 'warehouses' })
export class SasWarehouse {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'idempiere_id', type: 'bigint' })
  idempiereId: number;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @ManyToOne(() => SasOrganization)
  @JoinColumn({ name: 'organization_id' })
  organization?: SasOrganization;

  @Column({ unique: true })
  value: string;

  @Column()
  name: string;

  @Column({ nullable: true })
  description: string;

  @Column({ name: 'isactive', default: true })
  isActive: boolean;

  @Column({ name: 'isintransit', default: false })
  isInTransit: boolean;

  @Column({ name: 'isdisallownegativeinv', default: false })
  isDisallowNegativeInv: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @Column({ name: 'synced_at', type: 'timestamptz', nullable: true })
  syncedAt: Date | null;

  @OneToMany(() => SasLocator, (l) => l.warehouse)
  locators: SasLocator[];
}
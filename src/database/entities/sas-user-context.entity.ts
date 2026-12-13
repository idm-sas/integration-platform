import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn, ManyToOne, JoinColumn,
} from 'typeorm';
import { SasUserAccount } from './sas-user-account.entity';

@Entity({ schema: 'sas', name: 'user_context' })
export class SasUserContext {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId: string;

  @ManyToOne(() => SasUserAccount, (u) => u.contexts)
  @JoinColumn({ name: 'user_id' })
  user: SasUserAccount;

  @Column({ name: 'idempiere_client_id', type: 'bigint' })
  clientId: string;

  @Column({ name: 'idempiere_org_id', type: 'bigint' })
  orgId: string;

  @Column({ name: 'idempiere_role_id', type: 'bigint' })
  roleId: string;

  @Column({ name: 'idempiere_warehouse_id', type: 'bigint', nullable: true })
  warehouseId: string | null;

  @Column({ name: 'isdefault', type: 'boolean', default: false })
  isDefault: boolean;

  @Column({ name: 'isactive', type: 'boolean', default: true })
  isActive: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

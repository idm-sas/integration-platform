import {
  Entity, PrimaryGeneratedColumn, Column,
  CreateDateColumn, UpdateDateColumn, OneToMany,
} from 'typeorm';
import { SasUserContext } from './sas-user-context.entity';

@Entity({ schema: 'sas', name: 'user_account' })
export class SasUserAccount {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  /** AD_User_ID — bigint dikembalikan driver pg sebagai string */
  @Column({ name: 'idempiere_id', type: 'bigint' })
  idempiereId: string;

  /** AD_User.Name (nama login iDempiere) */
  @Column({ type: 'varchar', length: 100 })
  username: string;

  @Column({ name: 'full_name', type: 'varchar', length: 255 })
  fullName: string;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  phone: string | null;

  @Column({ name: 'isactive', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'date_last_login', type: 'timestamptz', nullable: true })
  dateLastLogin: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => SasUserContext, (c) => c.user)
  contexts: SasUserContext[];
}

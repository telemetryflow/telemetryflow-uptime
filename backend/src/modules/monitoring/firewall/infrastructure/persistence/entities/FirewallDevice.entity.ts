import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, DeleteDateColumn, Index,
} from 'typeorm';

@Entity('firewall_devices')
@Index(['organizationId'])
@Index(['organizationId', 'status'])
export class FirewallDeviceEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId?: string;

  @Column({ length: 255 })
  name: string;

  @Column({ length: 100 })
  vendor: string;

  @Column({ length: 100, nullable: true })
  model?: string;

  @Column({ length: 100, nullable: true })
  firmware?: string;

  @Column({ length: 100, nullable: true })
  serial?: string;

  @Column({ name: 'mgmt_ip', length: 45 })
  mgmtIp: string;

  @Column({ name: 'ha_status', length: 20, default: 'unknown' })
  haStatus: string;

  @Column({ length: 20, default: 'unknown' })
  status: string;

  @Column({ name: 'last_seen_at', type: 'timestamptz', nullable: true })
  lastSeenAt?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;
}

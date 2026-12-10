import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, DeleteDateColumn, OneToMany, Index,
} from 'typeorm';
import { NetworkDeviceTagEntity } from './NetworkDeviceTag.entity';
import { NetworkMonitoringRuleEntity } from './NetworkMonitoringRule.entity';

@Entity('network_devices')
@Index(['organizationId', 'status'])
@Index(['organizationId', 'type'])
export class NetworkDeviceEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ name: 'display_name', length: 255, nullable: true })
  displayName?: string;

  @Column({ length: 50 })
  type: string;

  @Column({ length: 100 })
  vendor: string;

  @Column({ length: 255, nullable: true })
  model?: string;

  @Column({ name: 'firmware_version', length: 100, nullable: true })
  firmwareVersion?: string;

  @Column({ name: 'serial_number', length: 255, nullable: true })
  serialNumber?: string;

  @Column({ name: 'ip_address', length: 45 })
  ipAddress: string;

  @Column({ name: 'management_ip', length: 45, nullable: true })
  managementIp?: string;

  @Column({ length: 255, nullable: true })
  hostname?: string;

  @Column({ name: 'connection_protocol', length: 20, default: 'snmp-v2c' })
  connectionProtocol: string;

  @Column({ nullable: true })
  port?: number;

  @Column({ length: 255, nullable: true })
  location?: string;

  @Column({ length: 100, nullable: true })
  site?: string;

  @Column({ length: 100, nullable: true })
  rack?: string;

  @Column({ length: 50, nullable: true })
  environment?: string;

  @Column({ length: 50, default: 'on-premise' })
  provider: string;

  @Column({ length: 100, nullable: true })
  region?: string;

  @Column({ length: 20, default: 'unknown' })
  status: string;

  @Column({ name: 'connection_config', type: 'jsonb', default: '{}' })
  connectionConfig: Record<string, unknown>;

  @Column({ name: 'collection_config', type: 'jsonb', default: '{}' })
  collectionConfig: Record<string, unknown>;

  @Column({ type: 'jsonb', default: '{}' })
  metadata: Record<string, unknown>;

  @Column({ name: 'last_seen_at', type: 'timestamptz', nullable: true })
  lastSeenAt?: Date;

  @Column({ name: 'last_error', type: 'text', nullable: true })
  lastError?: string;

  @Column({ name: 'error_count', default: 0 })
  errorCount: number;

  @Column({ name: 'maintenance_until', type: 'timestamptz', nullable: true })
  maintenanceUntil?: Date;

  @Column({ name: 'agent_id', length: 255, nullable: true })
  agentId?: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ name: 'workspace_id', type: 'uuid', nullable: true })
  workspaceId?: string;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;

  @OneToMany(() => NetworkDeviceTagEntity, (tag) => tag.device, { cascade: true })
  tags: NetworkDeviceTagEntity[];

  @OneToMany(() => NetworkMonitoringRuleEntity, (rule) => rule.device, { cascade: true })
  rules: NetworkMonitoringRuleEntity[];
}

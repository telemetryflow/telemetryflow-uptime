import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToMany,
  Index,
} from 'typeorm';
import { DatabaseInstanceTagEntity } from './DatabaseInstanceTag.entity';
import { DatabaseMonitoringRuleEntity } from './DatabaseMonitoringRule.entity';

@Entity('database_instances')
@Index(['organizationId', 'status'])
@Index(['organizationId', 'type'])
export class DatabaseInstanceEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ name: 'display_name', length: 255, nullable: true })
  displayName?: string;

  @Column({ length: 50 })
  type: string;

  @Column({ length: 500 })
  host: string;

  @Column()
  port: number;

  @Column({ name: 'database_name', length: 255, nullable: true })
  databaseName?: string;

  @Column({ length: 50, nullable: true })
  version?: string;

  @Column({ length: 50, default: 'self-hosted' })
  provider: string;

  @Column({ length: 100, nullable: true })
  region?: string;

  @Column({ length: 50, nullable: true })
  environment?: string;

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

  @OneToMany(() => DatabaseInstanceTagEntity, (tag) => tag.instance, { cascade: true })
  tags: DatabaseInstanceTagEntity[];

  @OneToMany(() => DatabaseMonitoringRuleEntity, (rule) => rule.instance, { cascade: true })
  rules: DatabaseMonitoringRuleEntity[];
}

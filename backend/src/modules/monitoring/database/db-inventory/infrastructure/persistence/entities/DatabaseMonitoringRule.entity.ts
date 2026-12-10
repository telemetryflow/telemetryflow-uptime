import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm';
import { DatabaseInstanceEntity } from './DatabaseInstance.entity';

@Entity('database_monitoring_rules')
@Index(['instanceId'])
@Index(['instanceId', 'enabled'])
@Index(['organizationId'])
export class DatabaseMonitoringRuleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'instance_id', type: 'uuid' })
  instanceId: string;

  @ManyToOne(() => DatabaseInstanceEntity, (instance) => instance.rules, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'instance_id' })
  instance: DatabaseInstanceEntity;

  @Column({ name: 'metric_name', length: 255 })
  metricName: string;

  @Column({ length: 10 })
  operator: string;

  @Column({ type: 'float' })
  threshold: number;

  @Column({ name: 'duration_seconds', default: 60 })
  durationSeconds: number;

  @Column({ length: 20, default: 'warning' })
  severity: string;

  @Column({ default: true })
  enabled: boolean;

  @Column({ name: 'notification_channel_ids', type: 'uuid', array: true, default: '{}' })
  notificationChannelIds: string[];

  @Column({ name: 'cooldown_seconds', default: 300 })
  cooldownSeconds: number;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ name: 'last_triggered_at', type: 'timestamptz', nullable: true })
  lastTriggeredAt?: Date;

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
}

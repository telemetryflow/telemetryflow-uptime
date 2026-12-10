import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, DeleteDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm';
import { DynamoDBTableEntity } from './DynamoDBTable.entity';

@Entity('db_dynamodb_alert_rules')
@Index('idx_dynamodb_alert_rules_org_workspace', ['organizationId', 'workspaceId'])
@Index('idx_dynamodb_alert_rules_table', ['tableId'])
export class DynamoDBAlertRuleEntity {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column({ length: 255 }) name: string;
  @Column({ type: 'text', nullable: true }) description: string;
  @Column({ type: 'uuid' }) tableId: string;
  @Column({ length: 50 }) ruleType: string;
  @Column({ length: 255 }) metricName: string;
  @Column({ length: 20, default: 'gt' }) operator: string;
  @Column({ type: 'float' }) threshold: number;
  @Column({ default: 300 }) durationSeconds: number;
  @Column({ length: 20, default: 'OK' }) state: string;
  @Column({ type: 'timestamptz', nullable: true }) lastEvaluatedAt: Date;
  @Column({ type: 'timestamptz', nullable: true }) lastTriggeredAt: Date;
  @Column({ default: 0 }) evaluationCount: number;
  @Column({ default: 0 }) triggerCount: number;
  @Column({ default: true }) enabled: boolean;
  @Column({ length: 20, default: 'warning' }) severity: string;
  @Column({ type: 'jsonb', default: '[]' }) notificationChannels: Record<string, unknown>[];
  @Column({ type: 'jsonb', default: '{}' }) labels: Record<string, string>;
  @Column({ type: 'jsonb', default: '{}' }) annotations: Record<string, string>;

  @Column({ type: 'uuid' }) organizationId: string;
  @Column({ type: 'uuid', nullable: true }) workspaceId: string;
  @Column({ type: 'uuid', nullable: true }) tenantId: string;

  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at' }) deletedAt: Date;

  @ManyToOne(() => DynamoDBTableEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'table_id' })
  table: DynamoDBTableEntity;
}

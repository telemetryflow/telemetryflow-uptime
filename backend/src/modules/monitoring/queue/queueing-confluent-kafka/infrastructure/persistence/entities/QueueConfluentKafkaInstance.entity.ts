import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm';

@Entity('queueing_confluent_kafka_instances')
@Index('idx_queueing_confluent_kafka_instances_org_status', ['organizationId', 'status'])
@Index('idx_queueing_confluent_kafka_instances_org_type', ['organizationId', 'type'])
@Index('idx_queueing_confluent_kafka_instances_last_seen', ['lastSeenAt'])
export class QueueConfluentKafkaInstanceEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ length: 50, default: 'confluent-kafka' })
  type: string;

  @Column({ length: 500 })
  host: string;

  @Column()
  port: number;

  @Column({ length: 20, default: 'unknown' })
  status: string;

  @Column({ name: 'connection_config', type: 'jsonb', default: '{}' })
  connectionConfig: Record<string, unknown>;

  @Column({ name: 'last_seen_at', type: 'timestamptz', nullable: true })
  lastSeenAt: Date;

  @Column({ type: 'jsonb', nullable: true })
  metadata: Record<string, unknown>;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ name: 'workspace_id', type: 'uuid', nullable: true })
  workspaceId: string;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at' })
  deletedAt: Date;
}

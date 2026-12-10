import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, DeleteDateColumn, Index, ManyToOne, JoinColumn } from 'typeorm';

@Entity('db_dynamodb_tables')
@Index('idx_dynamodb_tables_org_workspace', ['organizationId', 'workspaceId'])
@Index('idx_dynamodb_tables_instance', ['instanceId'])
@Index('idx_dynamodb_tables_region', ['region'])
export class DynamoDBTableEntity {
  @PrimaryGeneratedColumn('uuid') id: string;

  @Column({ length: 255 }) name: string;
  @Column({ length: 255, nullable: true }) displayName: string;
  @Column({ type: 'uuid' }) instanceId: string;
  @Column({ length: 100 }) region: string;
  @Column({ length: 500, nullable: true }) tableArn: string;
  @Column({ length: 50, default: 'CREATING' }) tableStatus: string;
  @Column({ length: 50, default: 'PAY_PER_REQUEST' }) billingMode: string;
  @Column({ length: 50, default: 'STANDARD' }) tableClass: string;
  @Column({ type: 'bigint', default: 0 }) itemCount: number;
  @Column({ type: 'bigint', default: 0 }) sizeBytes: number;

  @Column({ type: 'jsonb', default: '[]' }) keySchema: Record<string, unknown>[];
  @Column({ type: 'jsonb', default: '[]' }) attributeDefinitions: Record<string, unknown>[];
  @Column({ type: 'jsonb', default: '[]' }) gsiConfig: Record<string, unknown>[];
  @Column({ type: 'jsonb', default: '[]' }) lsiConfig: Record<string, unknown>[];
  @Column({ type: 'jsonb', default: '[]' }) replicaRegions: Record<string, unknown>[];
  @Column({ type: 'jsonb', default: '{}' }) autoScalingConfig: Record<string, unknown>;

  @Column({ default: false }) streamEnabled: boolean;
  @Column({ length: 500, nullable: true }) streamArn: string;
  @Column({ length: 50, nullable: true }) streamViewType: string;
  @Column({ default: false }) sseEnabled: boolean;
  @Column({ default: false }) pointInTimeRecovery: boolean;
  @Column({ default: false }) ttlEnabled: boolean;
  @Column({ length: 255, nullable: true }) ttlAttribute: string;
  @Column({ type: 'jsonb', default: '{}' }) tags: Record<string, string>;

  @Column({ length: 50, default: 'aws-dynamodb' }) provider: string;
  @Column({ type: 'uuid' }) organizationId: string;
  @Column({ type: 'uuid', nullable: true }) workspaceId: string;
  @Column({ type: 'uuid', nullable: true }) tenantId: string;
  @Column({ type: 'timestamptz', nullable: true }) lastSeenAt: Date;
  @Column({ type: 'jsonb', nullable: true }) metadata: Record<string, unknown>;

  @CreateDateColumn({ name: 'created_at' }) createdAt: Date;
  @UpdateDateColumn({ name: 'updated_at' }) updatedAt: Date;
  @DeleteDateColumn({ name: 'deleted_at' }) deletedAt: Date;
}

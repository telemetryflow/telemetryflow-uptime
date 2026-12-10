import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  OneToMany,
} from 'typeorm';
import { DatabaseInstanceTagEntity } from './DatabaseInstanceTag.entity';

@Entity('database_instances')
@Index('idx_db_pg_instances_org_status', ['organizationId', 'status'])
@Index('idx_db_pg_instances_org_type', ['organizationId', 'provider'])
@Index('idx_db_pg_instances_last_seen', ['lastSeenAt'])
export class DatabaseInstanceEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ name: 'display_name', length: 255, nullable: true })
  displayName: string;

  @Column({ length: 50, default: 'postgresql' })
  type: string;

  @Column({ length: 500 })
  host: string;

  @Column()
  port: number;

  @Column({ length: 50, nullable: true })
  version: string;

  @Column({ length: 50, nullable: true })
  provider: string;

  @Column({ length: 100, nullable: true })
  region: string;

  @Column({ length: 20, default: 'unknown' })
  status: string;

  @Column({ name: 'connection_config', type: 'jsonb', default: '{}' })
  connectionConfig: Record<string, unknown>;

  @Column({ name: 'collection_config', type: 'jsonb', default: '{}' })
  collectionConfig: Record<string, unknown>;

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

  @OneToMany(() => DatabaseInstanceTagEntity, (tag) => tag.instance)
  tags: DatabaseInstanceTagEntity[];
}

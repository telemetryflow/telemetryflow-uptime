import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
} from 'typeorm';

export interface DetectedSource {
  name: string;
  status: string;
  version?: string;
  native: boolean;
  message?: string;
}

export interface RecommendedSource {
  name: string;
  reason: string;
  installCommand?: string;
  docsUrl?: string;
}

@Entity('k8s_traffic_sources')
@Unique(['organizationId', 'clusterId'])
@Index(['organizationId'])
@Index(['clusterId'])
export class K8sTrafficSourceEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ name: 'tenant_id', type: 'uuid', nullable: true })
  tenantId?: string;

  @Column({ name: 'cluster_id', length: 255 })
  clusterId: string;

  @Column({ type: 'varchar', length: 50, default: '' })
  active: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  detected: DetectedSource[];

  @Column({ name: 'not_detected', type: 'jsonb', default: () => "'[]'" })
  notDetected: string[];

  @Column({ type: 'jsonb', nullable: true })
  recommended?: RecommendedSource | null;

  @Column({ name: 'cluster_info', type: 'jsonb', nullable: true })
  clusterInfo?: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}

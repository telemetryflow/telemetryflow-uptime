import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, DeleteDateColumn, Index,
} from 'typeorm';

@Entity('network_discovery_jobs')
@Index(['organizationId', 'status'])
export class NetworkDiscoveryJobEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ name: 'workspace_id', type: 'uuid', nullable: true })
  workspaceId?: string;

  @Column({ name: 'probe_id', type: 'uuid' })
  probeId: string;

  @Column({ name: 'cidr_range', length: 64 })
  cidrRange: string;

  @Column({ type: 'jsonb', default: '[]' })
  protocols: string[];

  @Column({ name: 'auto_register', type: 'boolean', default: false })
  autoRegister: boolean;

  @Column({ type: 'jsonb', default: '[]' })
  candidates: unknown[];

  @Column({ length: 20, default: 'pending' })
  status: string;

  @Column({ name: 'hosts_scanned', type: 'int', default: 0 })
  hostsScanned: number;

  @Column({ name: 'hosts_found', type: 'int', default: 0 })
  hostsFound: number;

  @Column({ name: 'devices_created', type: 'int', default: 0 })
  devicesCreated: number;

  @Column({ name: 'started_at', type: 'timestamptz', nullable: true })
  startedAt?: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt?: Date;

  @Column({ type: 'text', nullable: true })
  error?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;
}

import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, DeleteDateColumn, Index,
} from 'typeorm';

@Entity('network_sensors')
@Index(['organizationId', 'deviceId'])
export class NetworkSensorEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ name: 'workspace_id', type: 'uuid', nullable: true })
  workspaceId?: string;

  @Column({ name: 'device_id', type: 'uuid' })
  deviceId: string;

  @Column({ name: 'probe_id', type: 'uuid' })
  probeId: string;

  @Column({ name: 'group_id', type: 'uuid', nullable: true })
  groupId?: string;

  @Column({ length: 255 })
  name: string;

  @Column({ name: 'sensor_type', length: 100 })
  sensorType: string;

  @Column({ length: 30 })
  protocol: string;

  @Column({ name: 'polling_interval', type: 'int', default: 60 })
  pollingInterval: number;

  @Column({ name: 'last_value', type: 'double precision', nullable: true })
  lastValue?: number;

  @Column({ name: 'last_status', length: 20, default: 'none' })
  lastStatus: string;

  @Column({ name: 'last_error', type: 'text', nullable: true })
  lastError?: string;

  @Column({ name: 'warning_threshold', type: 'double precision', nullable: true })
  warningThreshold?: number;

  @Column({ name: 'error_threshold', type: 'double precision', nullable: true })
  errorThreshold?: number;

  @Column({ name: 'threshold_direction', length: 10, nullable: true })
  thresholdDirection?: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;
}

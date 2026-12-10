import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, DeleteDateColumn, Index,
} from 'typeorm';

@Entity('network_device_templates')
@Index(['vendor'])
export class NetworkDeviceTemplateEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid', nullable: true })
  organizationId?: string;

  @Column({ length: 100 })
  vendor: string;

  @Column({ name: 'model_pattern', length: 255 })
  modelPattern: string;

  @Column({ length: 255 })
  name: string;

  @Column({ name: 'sensor_bundle', type: 'jsonb', default: '[]' })
  sensorBundle: unknown[];

  @Column({ name: 'is_builtin', type: 'boolean', default: false })
  isBuiltin: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;
}

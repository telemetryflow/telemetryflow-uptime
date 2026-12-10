import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, DeleteDateColumn, Index,
} from 'typeorm';

@Entity('ot_tags')
@Index(['organizationId'])
@Index(['organizationId', 'deviceId'])
export class OtTagEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ name: 'device_id', type: 'uuid' })
  deviceId: string;

  @Column({ name: 'tag_name', length: 255 })
  tagName: string;

  @Column({ length: 255 })
  address: string;

  @Column({ name: 'data_type', length: 50 })
  dataType: string;

  @Column({ length: 50, nullable: true })
  unit?: string;

  @Column({ name: 'min_value', type: 'double precision', nullable: true })
  minValue?: number;

  @Column({ name: 'max_value', type: 'double precision', nullable: true })
  maxValue?: number;

  @Column({ name: 'last_value', type: 'double precision', nullable: true })
  lastValue?: number;

  @Column({ name: 'last_quality', length: 20, default: 'good' })
  lastQuality: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;
}

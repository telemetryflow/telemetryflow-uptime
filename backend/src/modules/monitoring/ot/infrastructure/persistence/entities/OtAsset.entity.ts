import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, DeleteDateColumn, Index,
} from 'typeorm';

@Entity('ot_assets')
@Index(['organizationId'])
@Index(['organizationId', 'ipAddress'])
export class OtAssetEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ name: 'device_id', type: 'uuid', nullable: true })
  deviceId?: string;

  @Column({ name: 'ip_address', length: 45 })
  ipAddress: string;

  @Column({ length: 100, nullable: true })
  vendor?: string;

  @Column({ length: 100, nullable: true })
  model?: string;

  @Column({ length: 100, nullable: true })
  firmware?: string;

  @Column({ length: 30, nullable: true })
  protocol?: string;

  @Column({ name: 'discovered_via', length: 100, nullable: true })
  discoveredVia?: string;

  @Column({ name: 'first_seen_at', type: 'timestamptz', nullable: true })
  firstSeenAt?: Date;

  @Column({ name: 'last_seen_at', type: 'timestamptz', nullable: true })
  lastSeenAt?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;
}

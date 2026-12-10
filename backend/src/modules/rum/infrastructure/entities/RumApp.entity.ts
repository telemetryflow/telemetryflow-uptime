import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from 'typeorm';

/**
 * TypeORM entity for rum_apps (PostgreSQL). Columns mirror the Wave-1 migration
 * 1726000000001-CreateRumApps. The public_key is NOT secret (safe to ship to browsers);
 * the security boundary is the origin_allowlist enforced server-side.
 */
@Entity('rum_apps')
@Index(['organizationId'])
@Index(['publicKey'], { unique: true })
export class RumAppEntity {
  @PrimaryColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ length: 255 })
  name: string;

  @Column({ name: 'public_key', length: 128 })
  publicKey: string;

  @Column({ name: 'origin_allowlist', type: 'jsonb', default: [] })
  originAllowlist: string[];

  @Column({
    name: 'sampling_head_rate',
    type: 'double precision',
    default: 1.0,
  })
  samplingHeadRate: number;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive: boolean;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdBy: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt: Date | null;
}

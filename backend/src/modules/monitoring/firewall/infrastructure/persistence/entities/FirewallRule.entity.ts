import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, DeleteDateColumn, Index,
} from 'typeorm';

@Entity('firewall_rules')
@Index(['organizationId'])
@Index(['organizationId', 'deviceId'])
export class FirewallRuleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'organization_id', type: 'uuid' })
  organizationId: string;

  @Column({ name: 'device_id', type: 'uuid' })
  deviceId: string;

  @Column({ name: 'rule_name', length: 255 })
  ruleName: string;

  @Column({ type: 'int', default: 0 })
  seq: number;

  @Column({ length: 255, default: 'any' })
  source: string;

  @Column({ length: 255, default: 'any' })
  destination: string;

  @Column({ length: 255, default: 'any' })
  service: string;

  @Column({ length: 10, default: 'allow' })
  action: string;

  @Column({ type: 'boolean', default: true })
  enabled: boolean;

  @Column({ name: 'hit_count', type: 'bigint', default: 0 })
  hitCount: string;

  @Column({ type: 'boolean', default: false })
  unused: boolean;

  @Column({ type: 'boolean', default: false })
  shadowed: boolean;

  @Column({ name: 'shadowed_by', type: 'uuid', nullable: true })
  shadowedBy?: string;

  @Column({ type: 'boolean', default: false })
  permissive: boolean;

  @Column({ type: 'boolean', default: false })
  duplicate: boolean;

  @Column({ name: 'last_hit_at', type: 'timestamptz', nullable: true })
  lastHitAt?: Date;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date;
}

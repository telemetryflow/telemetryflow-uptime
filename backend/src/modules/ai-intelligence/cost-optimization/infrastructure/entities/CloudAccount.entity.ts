import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("cloud_accounts")
@Index("idx_cloud_accounts_org_provider", ["organizationId", "provider"])
@Index("idx_cloud_accounts_org_status", ["organizationId", "status"])
export class CloudAccountEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId?: string;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({ type: "varchar", length: 30 })
  provider: string;

  @Column({
    name: "account_identifier",
    type: "varchar",
    length: 255,
    nullable: true,
  })
  accountIdentifier?: string;

  @Column({ type: "jsonb" })
  credentials: Record<string, any>;

  @Column({ name: "sync_config", type: "jsonb", default: {} })
  syncConfig: Record<string, any>;

  @Column({ type: "varchar", length: 20, default: "pending" })
  status: string;

  @Column({ name: "last_sync_at", type: "timestamptz", nullable: true })
  lastSyncAt?: Date;

  @Column({ name: "last_sync_error", type: "text", nullable: true })
  lastSyncError?: string;

  @Column({ name: "consecutive_sync_failures", type: "int", default: 0 })
  consecutiveSyncFailures: number;

  @Column({ name: "is_enabled", type: "boolean", default: true })
  isEnabled: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt?: Date;
}

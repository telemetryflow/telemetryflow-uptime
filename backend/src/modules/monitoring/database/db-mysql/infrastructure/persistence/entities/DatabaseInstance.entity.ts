import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("database_instances")
@Index("idx_db_instances_org_status", ["organizationId", "status"])
@Index("idx_db_instances_org_type", ["organizationId", "type"])
export class DatabaseInstanceEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ name: "display_name", length: 255, nullable: true })
  displayName: string;

  @Column({ length: 50 })
  type: string;

  @Column({ length: 500 })
  host: string;

  @Column()
  port: number;

  @Column({ length: 255 })
  username: string;

  @Column({ name: "encrypted_password", type: "text", nullable: true })
  encryptedPassword: string;

  @Column({ name: "database_name", length: 255, nullable: true })
  databaseName: string;

  @Column({ name: "tls_enabled", default: false })
  tlsEnabled: boolean;

  @Column({ length: 50, nullable: true })
  version: string;

  @Column({ length: 50, nullable: true })
  flavor: string;

  @Column({ length: 20, default: "unknown" })
  status: string;

  @Column({ name: "last_seen_at", type: "timestamptz", nullable: true })
  lastSeenAt: Date;

  @Column({ type: "jsonb", default: "{}" })
  tags: Record<string, string>;

  @Column({ name: "collection_interval_seconds", default: 15 })
  collectionIntervalSeconds: number;

  @Column({ name: "query_analytics_enabled", default: true })
  queryAnalyticsEnabled: boolean;

  @Column({ name: "schema_monitoring_enabled", default: true })
  schemaMonitoringEnabled: boolean;

  @Column({ name: "include_databases", type: "simple-array", default: "" })
  includeDatabases: string[];

  @Column({ name: "exclude_databases", type: "simple-array", default: "" })
  excludeDatabases: string[];

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string;

  @Column({ name: "tenant_id", type: "uuid", nullable: true })
  tenantId: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at" })
  deletedAt: Date;
}

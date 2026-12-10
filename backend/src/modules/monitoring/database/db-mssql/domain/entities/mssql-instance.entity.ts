import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

export enum AuthType {
  SQL_SERVER = "sql_server",
  WINDOWS_NTLM = "windows_ntlm",
  WINDOWS_KERBEROS = "windows_kerberos",
}

export enum InstanceStatus {
  ONLINE = "online",
  OFFLINE = "offline",
  DEGRADED = "degraded",
  UNKNOWN = "unknown",
}

export enum EngineEdition {
  PERSONAL = 1,
  STANDARD = 2,
  ENTERPRISE = 3,
  EXPRESS = 4,
  AZURE_SQL_DB = 5,
  AZURE_MI = 6,
  AZURE_EDGE = 7,
  STANDALONE = 8,
}

@Entity("mssql_instances")
@Index(["organizationId", "status"])
@Index(["organizationId", "host", "port", "instanceName"], { unique: true })
export class MssqlInstanceEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ name: "display_name", length: 255, nullable: true })
  displayName: string;

  @Column({ length: 500 })
  host: string;

  @Column({ default: 1433 })
  port: number;

  @Column({ name: "instance_name", length: 255, nullable: true })
  instanceName: string;

  @Column({ name: "auth_type", type: "enum", enum: AuthType, default: AuthType.SQL_SERVER })
  authType: AuthType;

  @Column({ length: 255, nullable: true })
  username: string;

  @Column({ name: "encrypted_password", type: "text", nullable: true })
  encryptedPassword: string;

  @Column({ length: 255, nullable: true })
  domain: string;

  @Column({ name: "database_name", length: 255, default: "master" })
  databaseName: string;

  @Column({ default: true })
  encrypt: boolean;

  @Column({ name: "trust_server_certificate", default: false })
  trustServerCertificate: boolean;

  @Column({ length: 255, nullable: true })
  edition: string;

  @Column({ name: "product_version", length: 50, nullable: true })
  productVersion: string;

  @Column({ name: "engine_edition", type: "int", nullable: true })
  engineEdition: number;

  @Column({ type: "enum", enum: InstanceStatus, default: InstanceStatus.UNKNOWN })
  status: InstanceStatus;

  @Column({ name: "last_seen_at", type: "timestamptz", nullable: true })
  lastSeenAt: Date;

  @Column({ type: "jsonb", default: "{}" })
  tags: Record<string, unknown>;

  @Column({ name: "collection_interval_seconds", default: 10 })
  collectionIntervalSeconds: number;

  @Column({ name: "query_analytics_enabled", default: true })
  queryAnalyticsEnabled: boolean;

  @Column({ name: "index_monitoring_enabled", default: true })
  indexMonitoringEnabled: boolean;

  @Column({ name: "ag_monitoring_enabled", default: true })
  agMonitoringEnabled: boolean;

  @Column({ name: "include_databases", type: "text", array: true, nullable: true })
  includeDatabases: string[];

  @Column({ name: "exclude_databases", type: "text", array: true, nullable: true })
  excludeDatabases: string[];

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string;

  @Column({ name: "tenant_id", type: "uuid", nullable: true })
  tenantId: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;

  isAzureSQLDB(): boolean {
    return this.engineEdition === EngineEdition.AZURE_SQL_DB;
  }

  isAzureMI(): boolean {
    return this.engineEdition === EngineEdition.AZURE_MI;
  }

  isEnterprise(): boolean {
    return this.engineEdition === EngineEdition.ENTERPRISE;
  }
}

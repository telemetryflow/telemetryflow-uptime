import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("db_monitoring_rds_postgresql_instances")
@Index(["organizationId"])
@Index(["credentialId"])
@Index(["organizationId", "dbInstanceIdentifier"], { unique: true })
@Index(["dbInstanceArn"])
export class RdsPostgresqlInstanceTypeOrmEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string;

  @Column({ name: "credential_id", type: "uuid" })
  credentialId: string;

  @Column({ name: "db_instance_identifier", length: 255 })
  dbInstanceIdentifier: string;

  @Column({ name: "db_instance_arn", length: 512 })
  dbInstanceArn: string;

  @Column({ name: "engine", length: 50 })
  engine: string;

  @Column({ name: "engine_version", length: 50, nullable: true })
  engineVersion: string;

  @Column({ name: "db_instance_class", length: 100, nullable: true })
  dbInstanceClass: string;

  @Column({ name: "db_instance_status", length: 50, nullable: true })
  dbInstanceStatus: string;

  @Column({ name: "allocated_storage", type: "integer", nullable: true })
  allocatedStorage: number;

  @Column({ name: "storage_type", length: 50, nullable: true })
  storageType: string;

  @Column({ name: "storage_encrypted", default: false })
  storageEncrypted: boolean;

  @Column({ name: "multi_az", default: false })
  multiAz: boolean;

  @Column({ name: "availability_zone", length: 50, nullable: true })
  availabilityZone: string;

  @Column({ name: "endpoint_address", length: 512, nullable: true })
  endpointAddress: string;

  @Column({ name: "endpoint_port", type: "integer", nullable: true })
  endpointPort: number;

  @Column({ name: "db_parameter_group", length: 255, nullable: true })
  dbParameterGroup: string;

  @Column({ name: "backup_retention_period", type: "integer", default: 0 })
  backupRetentionPeriod: number;

  @Column({ name: "preferred_backup_window", length: 50, nullable: true })
  preferredBackupWindow: string;

  @Column({ name: "preferred_maintenance_window", length: 50, nullable: true })
  preferredMaintenanceWindow: string;

  @Column({ name: "auto_minor_version_upgrade", default: true })
  autoMinorVersionUpgrade: boolean;

  @Column({ name: "deletion_protection", default: true })
  deletionProtection: boolean;

  @Column({ name: "max_allocated_storage", type: "integer", nullable: true })
  maxAllocatedStorage: number;

  @Column({ name: "storage_throughput", type: "integer", nullable: true })
  storageThroughput: number;

  /** ARN of the read replica source, if this is a replica */
  @Column({ name: "read_replica_source_identifier", length: 255, nullable: true })
  readReplicaSourceIdentifier: string;

  /** JSONB array of read replica identifiers */
  @Column({ name: "read_replica_identifiers", type: "jsonb", default: "'[]'" })
  readReplicaIdentifiers: string[];

  /** Whether Performance Insights are enabled */
  @Column({ name: "performance_insights_enabled", default: false })
  performanceInsightsEnabled: boolean;

  @Column({ name: "performance_insights_retention_days", type: "integer", nullable: true })
  performanceInsightsRetentionDays: number;

  /** Whether Enhanced Monitoring is enabled */
  @Column({ name: "enhanced_monitoring_enabled", default: false })
  enhancedMonitoringEnabled: boolean;

  /** CloudWatch logs exports enabled */
  @Column({ name: "enabled_cloudwatch_logs_exports", type: "jsonb", default: "'[]'" })
  enabledCloudwatchLogsExports: string[];

  /** Instance creation time in AWS */
  @Column({ name: "instance_create_time", type: "timestamptz", nullable: true })
  instanceCreateTime: Date;

  /** Pending modified values from AWS (maintenance, scaling) */
  @Column({ name: "pending_modified_values", type: "jsonb", nullable: true })
  pendingModifiedValues: Record<string, unknown> | null;

  /** VPC security groups */
  @Column({ name: "vpc_security_groups", type: "jsonb", default: "'[]'" })
  vpcSecurityGroups: Array<{ vpcSecurityGroupId: string; status: string }>;

  /** Custom tags from AWS */
  @Column({ name: "aws_tags", type: "jsonb", default: "'[]'" })
  awsTags: Array<{ key: string; value: string }>;

  /** Last successful sync with AWS */
  @Column({ name: "last_sync_at", type: "timestamptz", nullable: true })
  lastSyncAt: Date;

  /** Last error message during sync */
  @Column({ name: "last_sync_error", length: 1024, nullable: true })
  lastSyncError: string;

  /** Custom display name set by user */
  @Column({ name: "display_name", length: 255, nullable: true })
  displayName: string;

  /** User-defined tags */
  @Column({ name: "tags", type: "jsonb", default: "'{}'" })
  tags: Record<string, string>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;
}

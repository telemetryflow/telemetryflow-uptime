import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, DeleteDateColumn, Index } from "typeorm";

@Entity("db_monitoring_rds_mysql_instances")
export class RdsMysqlInstanceEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  @Index("IDX_rds_mysql_inst_org")
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string;

  @Column({ name: "credential_id", type: "uuid" })
  @Index("IDX_rds_mysql_inst_cred")
  credentialId: string;

  @Column({ name: "db_instance_identifier", length: 255 })
  dbInstanceIdentifier: string;

  @Column({ name: "display_name", length: 255, nullable: true })
  displayName: string;

  @Column({ length: 50 })
  @Index("IDX_rds_mysql_inst_engine")
  engine: string;

  @Column({ name: "engine_version", length: 50, nullable: true })
  engineVersion: string;

  @Column({ name: "db_instance_class", length: 100, nullable: true })
  dbInstanceClass: string;

  @Column({ name: "storage_type", length: 50, nullable: true })
  storageType: string;

  @Column({ name: "allocated_storage", nullable: true })
  allocatedStorage: number;

  @Column({ name: "max_allocated_storage", nullable: true })
  maxAllocatedStorage: number;

  @Column({ name: "storage_encrypted", default: false })
  storageEncrypted: boolean;

  @Column({ name: "multi_az", default: false })
  multiAz: boolean;

  @Column({ name: "availability_zone", length: 50, nullable: true })
  availabilityZone: string;

  @Column({ name: "endpoint_address", length: 512, nullable: true })
  endpointAddress: string;

  @Column({ name: "endpoint_port", nullable: true })
  endpointPort: number;

  @Column({ name: "vpc_id", length: 100, nullable: true })
  vpcId: string;

  @Column({ name: "subnet_group", length: 255, nullable: true })
  subnetGroup: string;

  @Column({ name: "parameter_group", length: 255, nullable: true })
  parameterGroup: string;

  @Column({ name: "db_status", length: 50, nullable: true })
  @Index("IDX_rds_mysql_inst_status")
  dbStatus: string;

  @Column({ name: "performance_insights_enabled", default: false })
  performanceInsightsEnabled: boolean;

  @Column({ name: "enhanced_monitoring_enabled", default: false })
  enhancedMonitoringEnabled: boolean;

  @Column({ name: "enhanced_monitoring_interval", nullable: true })
  enhancedMonitoringInterval: number;

  @Column({ name: "is_read_replica", default: false })
  isReadReplica: boolean;

  @Column({ name: "source_db_identifier", length: 255, nullable: true })
  sourceDbIdentifier: string;

  @Column({ name: "read_replica_identifiers", type: "jsonb", default: "'[]'" })
  readReplicaIdentifiers: string[];

  @Column({ name: "backup_retention_period", nullable: true })
  backupRetentionPeriod: number;

  @Column({ name: "preferred_backup_window", length: 50, nullable: true })
  preferredBackupWindow: string;

  @Column({ name: "preferred_maintenance_window", length: 50, nullable: true })
  preferredMaintenanceWindow: string;

  @Column({ name: "pending_modified_values", type: "jsonb", nullable: true })
  pendingModifiedValues: any;

  @Column({ name: "agent_connection_id", type: "uuid", nullable: true })
  agentConnectionId: string;

  @Column({ name: "collection_enabled", default: true })
  collectionEnabled: boolean;

  @Column({ name: "last_metadata_refresh_at", type: "timestamptz", nullable: true })
  lastMetadataRefreshAt: Date;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at" })
  deletedAt: Date;
}

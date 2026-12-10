import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from "typeorm";

@Entity("aurora_cluster_topology")
@Index(["organizationId"])
@Index(["dbConnectionId"])
@Index(["organizationId", "clusterIdentifier"], { unique: true })
export class AuroraClusterTopologyEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string;

  @Column({ name: "db_connection_id", type: "uuid" })
  dbConnectionId: string;

  @Column({ name: "cluster_arn", length: 512 })
  clusterArn: string;

  @Column({ name: "cluster_identifier", length: 255 })
  clusterIdentifier: string;

  @Column({ name: "engine_type", length: 50 })
  engineType: string;

  @Column({ name: "engine_version", length: 50, nullable: true })
  engineVersion: string;

  @Column({ name: "cluster_status", length: 50, nullable: true })
  clusterStatus: string;

  @Column({ name: "writer_instance_id", length: 255, nullable: true })
  writerInstanceId: string;

  @Column({ name: "reader_instance_ids", type: "jsonb", default: "'[]'" })
  readerInstanceIds: string[];

  @Column({ name: "cluster_endpoint", length: 512, nullable: true })
  clusterEndpoint: string;

  @Column({ name: "reader_endpoint", length: 512, nullable: true })
  readerEndpoint: string;

  @Column({ name: "custom_endpoints", type: "jsonb", default: "'[]'" })
  customEndpoints: Array<{ endpoint: string; targetInstances: string[] }>;

  @Column({ name: "availability_zones", type: "jsonb", default: "'[]'" })
  availabilityZones: string[];

  @Column({ name: "is_serverless_v2", default: false })
  isServerlessV2: boolean;

  @Column({ name: "min_acu", type: "decimal", precision: 5, scale: 1, nullable: true })
  minAcu: number;

  @Column({ name: "max_acu", type: "decimal", precision: 5, scale: 1, nullable: true })
  maxAcu: number;

  @Column({ name: "is_global_database", default: false })
  isGlobalDatabase: boolean;

  @Column({ name: "global_cluster_arn", length: 512, nullable: true })
  globalClusterArn: string;

  @Column({ name: "backtrack_window", nullable: true })
  backtrackWindow: number;

  @Column({ name: "parallel_query_enabled", default: false })
  parallelQueryEnabled: boolean;

  @Column({ name: "deletion_protection", default: true })
  deletionProtection: boolean;

  @Column({ name: "last_topology_sync_at", type: "timestamptz", nullable: true })
  lastTopologySyncAt: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;
}

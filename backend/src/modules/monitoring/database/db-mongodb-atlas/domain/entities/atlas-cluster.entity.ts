import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn, DeleteDateColumn, Index, ManyToOne, JoinColumn } from "typeorm";
import { AtlasConnectionEntity } from "./atlas-connection.entity";

@Entity("atlas_clusters")
@Index("IDX_atlas_clusters_org_status", ["organizationId", "stateName"])
@Index("UQ_atlas_clusters_connection_name", ["connectionId", "clusterName"], { unique: true })
export class AtlasClusterEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "connection_id" })
  @Index("IDX_atlas_clusters_connection_id")
  connectionId: string;

  @Column({ type: "uuid", name: "organization_id" })
  @Index("IDX_atlas_clusters_org_id")
  organizationId: string;

  @Column({ type: "uuid", name: "workspace_id" })
  @Index("IDX_atlas_clusters_workspace_id")
  workspaceId: string;

  @Column({ length: 255, name: "cluster_name" })
  clusterName: string;

  @Column({ length: 50, nullable: true, name: "cluster_type" })
  clusterType: string;

  @Column({ length: 50, nullable: true, name: "mongodb_version" })
  mongodbVersion: string;

  @Column({ length: 50, nullable: true, name: "state_name" })
  stateName: string;

  @Column({ length: 50, nullable: true, name: "provider_name" })
  providerName: string;

  @Column({ length: 50, nullable: true, name: "instance_size_name" })
  instanceSizeName: string;

  @Column({ length: 100, nullable: true, name: "region_name" })
  regionName: string;

  @Column({ type: "float", nullable: true, name: "disk_size_gb" })
  diskSizeGb: number;

  @Column({ default: false, name: "backup_enabled" })
  backupEnabled: boolean;

  @Column({ default: false, name: "pit_enabled" })
  pitEnabled: boolean;

  @Column({ type: "jsonb", default: "'{}'", name: "auto_scaling_compute" })
  autoScalingCompute: any;

  @Column({ type: "jsonb", default: "'{}'", name: "auto_scaling_disk" })
  autoScalingDisk: any;

  @Column({ length: 500, nullable: true, name: "connection_string_srv" })
  connectionStringSrv: string;

  @Column({ length: 500, nullable: true, name: "connection_string_std" })
  connectionStringStd: string;

  @Column({ type: "jsonb", default: "'{}'" })
  metadata: any;

  @Column({ type: "timestamptz", nullable: true, name: "last_sync_at" })
  lastSyncAt: Date;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at" })
  deletedAt: Date;

  @ManyToOne(() => AtlasConnectionEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "connection_id" })
  connection: AtlasConnectionEntity;
}

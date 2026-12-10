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
import { AuroraClusterTopologyEntity } from "./AuroraClusterTopology.entity";

@Entity("global_database_status")
@Index(["organizationId", "globalClusterIdentifier"], { unique: true })
export class GlobalDatabaseStatusEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "global_cluster_arn", length: 512 })
  globalClusterArn: string;

  @Column({ name: "global_cluster_identifier", length: 255 })
  globalClusterIdentifier: string;

  @Column({ name: "primary_cluster_id", type: "uuid", nullable: true })
  primaryClusterId: string;

  @Column({ name: "primary_region", length: 50, nullable: true })
  primaryRegion: string;

  @Column({ name: "secondary_clusters", type: "jsonb", default: "'[]'" })
  secondaryClusters: Array<{ clusterId: string; region: string; status: string }>;

  @Column({ name: "secondary_regions", type: "jsonb", default: "'[]'" })
  secondaryRegions: string[];

  @Column({ name: "replication_status", length: 50, nullable: true })
  replicationStatus: string;

  @Column({ name: "storage_encrypted", default: true })
  storageEncrypted: boolean;

  @Column({ name: "last_sync_at", type: "timestamptz", nullable: true })
  lastSyncAt: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;

  @ManyToOne(() => AuroraClusterTopologyEntity, { nullable: true })
  @JoinColumn({ name: "primary_cluster_id" })
  primaryCluster: AuroraClusterTopologyEntity;
}

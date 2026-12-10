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

@Entity("aurora_instance_status")
@Index(["clusterTopologyId"])
@Index(["role"])
@Index(["organizationId", "instanceIdentifier"], { unique: true })
export class AuroraInstanceStatusEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "cluster_topology_id", type: "uuid" })
  clusterTopologyId: string;

  @Column({ name: "instance_identifier", length: 255 })
  instanceIdentifier: string;

  @Column({ name: "instance_arn", length: 512, nullable: true })
  instanceArn: string;

  @Column({ name: "instance_class", length: 100, nullable: true })
  instanceClass: string;

  @Column({ length: 20 })
  role: string;

  @Column({ name: "availability_zone", length: 50, nullable: true })
  availabilityZone: string;

  @Column({ length: 50, nullable: true })
  status: string;

  @Column({ name: "is_serverless_v2", default: false })
  isServerlessV2: boolean;

  @Column({ name: "current_acu", type: "decimal", precision: 5, scale: 1, nullable: true })
  currentAcu: number;

  @Column({ name: "promotion_tier", default: 1 })
  promotionTier: number;

  @Column({ name: "performance_insights_arn", length: 512, nullable: true })
  performanceInsightsArn: string;

  @Column({ name: "engine_version", length: 50, nullable: true })
  engineVersion: string;

  @Column({ name: "auto_minor_version_upgrade", default: true })
  autoMinorVersionUpgrade: boolean;

  @Column({ name: "last_status_sync_at", type: "timestamptz", nullable: true })
  lastStatusSyncAt: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;

  @ManyToOne(() => AuroraClusterTopologyEntity)
  @JoinColumn({ name: "cluster_topology_id" })
  clusterTopology: AuroraClusterTopologyEntity;
}

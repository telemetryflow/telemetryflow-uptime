import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { KubernetesClusterEntity } from "./KubernetesCluster.entity";

@Entity("kubernetes_namespaces")
@Index(["clusterId"])
@Index(["status", "clusterId"])
@Index(["name", "clusterId"])
export class KubernetesNamespaceEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "cluster_id" })
  clusterId: string;

  @ManyToOne(() => KubernetesClusterEntity, (cluster) => cluster.namespaces, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "cluster_id" })
  cluster: KubernetesClusterEntity;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  uid: string;

  @Column({ type: "varchar", length: 20 })
  status: string;

  @Column({ type: "jsonb", default: {} })
  labels: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  annotations: Record<string, string>;

  @Column({ type: "jsonb", nullable: true, name: "resource_quota" })
  resourceQuota: Record<string, unknown>;

  // ── Describe-level columns ──────────────────────────────────────────────
  @Column({ type: "jsonb", default: [], name: "limit_ranges" })
  limitRanges: Record<string, unknown>[];

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;
}

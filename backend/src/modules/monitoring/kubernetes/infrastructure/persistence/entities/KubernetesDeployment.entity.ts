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
import { KubernetesNamespaceEntity } from "./KubernetesNamespace.entity";

@Entity("kubernetes_deployments")
@Index(["clusterId"])
@Index(["namespaceId", "clusterId"])
@Index(["organizationId", "clusterId"])
@Index(["name", "clusterId", "namespaceId"])
export class KubernetesDeploymentEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "cluster_id" })
  clusterId: string;

  @ManyToOne(() => KubernetesClusterEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "cluster_id" })
  cluster: KubernetesClusterEntity;

  @Column({ type: "uuid", name: "namespace_id", nullable: true })
  namespaceId: string;

  // FK: deployments → namespaces (SET NULL on namespace delete)
  @ManyToOne(() => KubernetesNamespaceEntity, { onDelete: "SET NULL", nullable: true, createForeignKeyConstraints: false })
  @JoinColumn({ name: "namespace_id" })
  namespace: KubernetesNamespaceEntity;

  @Column({ type: "uuid", name: "organization_id" })
  organizationId: string;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  uid: string;

  @Column({ type: "integer", default: 1 })
  replicas: number;

  @Column({ type: "integer", default: 0, name: "ready_replicas" })
  readyReplicas: number;

  @Column({ type: "integer", default: 0, name: "available_replicas" })
  availableReplicas: number;

  @Column({ type: "integer", default: 0, name: "unavailable_replicas" })
  unavailableReplicas: number;

  @Column({ type: "integer", default: 0, name: "updated_replicas" })
  updatedReplicas: number;

  @Column({ type: "jsonb", default: {} })
  strategy: Record<string, unknown>;

  @Column({ type: "jsonb", default: [] })
  containers: Record<string, unknown>[];

  @Column({ type: "jsonb", default: {} })
  labels: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  annotations: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  selector: Record<string, string>;

  @Column({ type: "jsonb", default: [] })
  conditions: Record<string, unknown>[];

  @Column({ type: "integer", default: 1 })
  generation: number;

  @Column({ type: "integer", nullable: true, name: "observed_generation" })
  observedGeneration: number;

  // ── Describe-level columns ──────────────────────────────────────────────
  @Column({ type: "integer", default: 0, name: "min_ready_seconds" })
  minReadySeconds: number;

  @Column({ type: "integer", nullable: true, name: "revision_history_limit" })
  revisionHistoryLimit: number;

  @Column({ type: "integer", nullable: true, name: "progress_deadline_seconds" })
  progressDeadlineSeconds: number;

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;
}

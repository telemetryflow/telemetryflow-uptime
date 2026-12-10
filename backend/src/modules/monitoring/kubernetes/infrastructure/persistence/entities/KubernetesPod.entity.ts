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
import { KubernetesNodeEntity } from "./KubernetesNode.entity";

@Entity("kubernetes_pods")
@Index(["clusterId"])
@Index(["namespaceId", "clusterId"])
@Index(["nodeId", "clusterId"])
@Index(["phase", "clusterId"])
@Index(["name", "clusterId"])
export class KubernetesPodEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "cluster_id" })
  clusterId: string;

  @ManyToOne(() => KubernetesClusterEntity, (cluster) => cluster.pods, {
    onDelete: "CASCADE",
  })
  @JoinColumn({ name: "cluster_id" })
  cluster: KubernetesClusterEntity;

  @Column({ type: "uuid", nullable: true, name: "namespace_id" })
  namespaceId: string;

  // FK: pods → namespaces (SET NULL on namespace delete — pods outlive namespaces during sync)
  @ManyToOne(() => KubernetesNamespaceEntity, { onDelete: "SET NULL", nullable: true, createForeignKeyConstraints: false })
  @JoinColumn({ name: "namespace_id" })
  namespace: KubernetesNamespaceEntity;

  @Column({ type: "uuid", nullable: true, name: "node_id" })
  nodeId: string;

  // FK: pods → nodes (SET NULL on node delete — pods may temporarily lose node assignment)
  @ManyToOne(() => KubernetesNodeEntity, { onDelete: "SET NULL", nullable: true, createForeignKeyConstraints: false })
  @JoinColumn({ name: "node_id" })
  node: KubernetesNodeEntity;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  uid: string;

  @Column({ type: "varchar", length: 20 })
  phase: string;

  @Column({ type: "varchar", length: 45, nullable: true })
  ip: string;

  @Column({ type: "varchar", length: 20, nullable: true, name: "qos_class" })
  qosClass: string;

  @Column({ type: "integer", default: 0, name: "restart_count" })
  restartCount: number;

  @Column({ type: "timestamp", nullable: true, name: "start_time" })
  startTime: Date;

  @Column({ type: "jsonb", default: [] })
  containers: Record<string, unknown>[];

  @Column({ type: "jsonb", default: {} })
  labels: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  annotations: Record<string, string>;

  @Column({ type: "jsonb", default: [] })
  conditions: Record<string, unknown>[];

  // ── Describe-level columns ──────────────────────────────────────────────
  @Column({ type: "jsonb", default: [] })
  tolerations: Record<string, unknown>[];

  @Column({ type: "jsonb", default: [] })
  volumes: Record<string, unknown>[];

  @Column({ type: "jsonb", default: [], name: "init_containers" })
  initContainers: Record<string, unknown>[];

  @Column({ type: "varchar", length: 50, nullable: true, name: "owner_kind" })
  ownerKind: string;

  @Column({ type: "varchar", length: 255, nullable: true, name: "owner_name" })
  ownerName: string;

  @Column({ type: "varchar", length: 255, nullable: true, name: "service_account" })
  serviceAccount: string;

  @Column({ type: "integer", nullable: true })
  priority: number;

  @Column({ type: "varchar", length: 255, nullable: true, name: "priority_class" })
  priorityClass: string;

  @Column({ type: "varchar", length: 50, nullable: true, name: "dns_policy" })
  dnsPolicy: string;

  @Column({ type: "boolean", default: false, name: "host_network" })
  hostNetwork: boolean;

  @Column({ type: "jsonb", default: {}, name: "node_selector" })
  nodeSelector: Record<string, string>;

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;
}

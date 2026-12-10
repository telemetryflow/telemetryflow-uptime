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

@Entity("kubernetes_nodes")
@Index(["clusterId"])
@Index(["status", "clusterId"])
@Index(["name", "clusterId"])
export class KubernetesNodeEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "cluster_id" })
  clusterId: string;

  @ManyToOne(() => KubernetesClusterEntity, (cluster) => cluster.nodes, {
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

  @Column({ type: "jsonb", default: [] })
  roles: string[];

  @Column({
    type: "varchar",
    length: 50,
    nullable: true,
    name: "kubernetes_version",
  })
  kubernetesVersion: string;

  @Column({ type: "varchar", length: 255, nullable: true, name: "os_image" })
  osImage: string;

  @Column({
    type: "varchar",
    length: 100,
    nullable: true,
    name: "container_runtime",
  })
  containerRuntime: string;

  @Column({ type: "varchar", length: 20, nullable: true, name: "cpu_capacity" })
  cpuCapacity: string;

  @Column({
    type: "varchar",
    length: 20,
    nullable: true,
    name: "memory_capacity",
  })
  memoryCapacity: string;

  @Column({ type: "integer", nullable: true, name: "pod_capacity" })
  podCapacity: number;

  @Column({ type: "varchar", length: 45, nullable: true, name: "internal_ip" })
  internalIp: string;

  @Column({ type: "jsonb", default: {} })
  labels: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  annotations: Record<string, string>;

  @Column({ type: "jsonb", default: [] })
  conditions: Record<string, unknown>[];

  // ── Describe-level columns ──────────────────────────────────────────────
  @Column({ type: "jsonb", default: [] })
  taints: Record<string, unknown>[];

  @Column({ type: "varchar", length: 50, nullable: true, name: "cpu_allocatable" })
  cpuAllocatable: string;

  @Column({ type: "varchar", length: 50, nullable: true, name: "memory_allocatable" })
  memoryAllocatable: string;

  @Column({ type: "varchar", length: 45, nullable: true, name: "external_ip" })
  externalIp: string;

  @Column({ type: "varchar", length: 20, nullable: true })
  architecture: string;

  @Column({ type: "jsonb", default: [] })
  images: Record<string, unknown>[];

  @Column({ type: "jsonb", default: [] })
  addresses: Record<string, unknown>[];

  @Column({ type: "jsonb", nullable: true, name: "system_info" })
  systemInfo: Record<string, unknown>;

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;
}

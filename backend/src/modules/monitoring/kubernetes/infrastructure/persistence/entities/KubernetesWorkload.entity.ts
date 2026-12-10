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

@Entity("kubernetes_workloads")
@Index(["clusterId"])
@Index(["namespaceId", "clusterId"])
@Index(["kind", "clusterId"])
@Index(["name", "kind", "clusterId", "namespaceId"])
export class KubernetesWorkloadEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "uuid", name: "cluster_id" })
  clusterId: string;

  @ManyToOne(() => KubernetesClusterEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "cluster_id" })
  cluster: KubernetesClusterEntity;

  @Column({ type: "uuid", name: "namespace_id", nullable: true })
  namespaceId: string;

  @Column({ type: "uuid", name: "organization_id", nullable: true })
  organizationId: string;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({ type: "varchar", length: 50 })
  kind: string; // StatefulSet | DaemonSet | ReplicaSet | Job | CronJob

  @Column({ type: "varchar", length: 255 })
  namespace: string;

  @Column({ type: "integer", default: 0 })
  desired: number;

  @Column({ type: "integer", default: 0 })
  current: number;

  @Column({ type: "integer", default: 0 })
  ready: number;

  @Column({ type: "integer", default: 0 })
  succeeded: number;

  @Column({ type: "integer", default: 0 })
  failed: number;

  @Column({ type: "integer", default: 0 })
  active: number;

  @Column({ type: "jsonb", default: {} })
  labels: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  annotations: Record<string, string>;

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;
}

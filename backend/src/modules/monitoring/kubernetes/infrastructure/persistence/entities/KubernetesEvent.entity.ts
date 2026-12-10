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

@Entity("kubernetes_events")
@Index(["clusterId"])
@Index(["namespaceId", "clusterId"])
@Index(["type", "clusterId"])
@Index(["involvedKind", "involvedName", "clusterId"])
@Index(["lastTimestamp", "clusterId"])
export class KubernetesEventEntity {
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

  @Column({ type: "varchar", length: 20 })
  type: string; // Normal | Warning

  @Column({ type: "varchar", length: 255 })
  reason: string;

  @Column({ type: "text" })
  message: string;

  @Column({ type: "varchar", length: 255 })
  source: string;

  @Column({ type: "varchar", length: 100, name: "involved_kind" })
  involvedKind: string;

  @Column({ type: "varchar", length: 255, name: "involved_name" })
  involvedName: string;

  @Column({ type: "varchar", length: 255, nullable: true })
  namespace: string;

  @Column({ type: "integer", default: 1 })
  count: number;

  @Column({ type: "timestamp", name: "first_timestamp" })
  firstTimestamp: Date;

  @Column({ type: "timestamp", name: "last_timestamp" })
  lastTimestamp: Date;

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;
}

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

@Entity("kubernetes_gateways")
@Index(["clusterId"])
@Index(["namespaceId", "clusterId"])
@Index(["name", "clusterId", "namespaceId"])
export class KubernetesGatewayEntity {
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

  @Column({ type: "varchar", length: 255 })
  namespace: string;

  @Column({ type: "varchar", length: 255, nullable: true, name: "gateway_class_name" })
  gatewayClassName: string;

  @Column({ type: "jsonb", default: [] })
  listeners: Record<string, unknown>[];

  @Column({ type: "jsonb", default: [] })
  addresses: Record<string, unknown>[];

  @Column({ type: "integer", default: 0, name: "attached_routes" })
  attachedRoutes: number;

  @Column({ type: "varchar", length: 64, nullable: true })
  status: string;

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;
}

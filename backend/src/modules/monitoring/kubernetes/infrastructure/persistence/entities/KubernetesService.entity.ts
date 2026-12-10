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

@Entity("kubernetes_services")
@Index(["clusterId"])
@Index(["namespaceId", "clusterId"])
@Index(["type", "clusterId"])
@Index(["name", "clusterId", "namespaceId"])
export class KubernetesServiceEntity {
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

  @Column({ type: "varchar", length: 50 })
  type: string; // ClusterIP | NodePort | LoadBalancer | ExternalName

  @Column({ type: "varchar", length: 64, nullable: true, name: "cluster_ip" })
  clusterIP: string;

  @Column({ type: "jsonb", default: [], name: "external_ips" })
  externalIPs: string[];

  @Column({ type: "jsonb", default: [] })
  ports: Record<string, unknown>[];

  @Column({ type: "jsonb", default: {}, nullable: true })
  selector: Record<string, string>;

  @Column({ type: "integer", default: 0, name: "endpoint_count" })
  endpointCount: number;

  @Column({ type: "jsonb", default: {} })
  labels: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  annotations: Record<string, string>;

  // ── Describe-level columns ──────────────────────────────────────────────
  @Column({ type: "varchar", length: 50, nullable: true, name: "session_affinity" })
  sessionAffinity: string;

  @Column({ type: "varchar", length: 50, nullable: true, name: "external_traffic_policy" })
  externalTrafficPolicy: string;

  @Column({ type: "integer", nullable: true, name: "health_check_node_port" })
  healthCheckNodePort: number;

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;
}

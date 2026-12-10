import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import {
  NodeType,
  NetworkNodeStatus,
} from "../../../domain/aggregates/NetworkNode";

@Entity("network_map_nodes")
@Index(["organizationId"])
@Index(["organizationId", "status"])
@Index(["type"])
@Index(["ipAddress"])
@Index(["cluster"])
@Index(["namespace"])
export class NetworkNodeEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ type: "enum", enum: NodeType })
  type: NodeType;

  @Column({
    type: "enum",
    enum: NetworkNodeStatus,
    default: NetworkNodeStatus.UNKNOWN,
  })
  status: NetworkNodeStatus;

  @Column({ name: "ip_address", length: 45, nullable: true })
  ipAddress: string;

  @Column({ length: 255, nullable: true })
  hostname: string;

  @Column({ type: "int", nullable: true })
  port: number;

  @Column({ length: 255, nullable: true })
  namespace: string;

  @Column({ length: 255, nullable: true })
  cluster: string;

  @Column({ length: 100, nullable: true })
  region: string;

  @Column({ length: 100, nullable: true })
  zone: string;

  @Column({ length: 100, nullable: true })
  provider: string;

  @Column({ name: "is_external", type: "boolean", default: false })
  isExternal: boolean;

  @Column({ name: "country_code", length: 10, nullable: true })
  countryCode: string;

  @Column({ name: "cloud_provider", length: 50, nullable: true })
  cloudProvider: string;

  @Column({ length: 20, nullable: true })
  asn: string;

  @Column({ name: "discovered_from", length: 50, nullable: true })
  discoveredFrom: string;

  @Column({ name: "last_seen_at", type: "timestamptz", nullable: true })
  lastSeenAt: Date;

  // K8S-specific fields for topology rendering
  @Column({ name: "kubernetes_resource_type", length: 50, nullable: true })
  kubernetesResourceType: string;

  @Column({ name: "kubernetes_id", type: "uuid", nullable: true })
  kubernetesId: string;

  @Column({ name: "kubernetes_cluster_name", length: 255, nullable: true })
  kubernetesClusterName: string;

  @Column({ name: "kubernetes_namespace", length: 255, nullable: true })
  kubernetesNamespace: string;

  @Column({ name: "pod_ip", length: 45, nullable: true })
  podIP: string;

  @Column({ name: "service_cluster_ip", length: 45, nullable: true })
  serviceClusterIP: string;

  @Column({ name: "parent_node_id", type: "uuid", nullable: true })
  parentNodeId: string;

  @Column({ name: "kubernetes_labels", type: "jsonb", nullable: true })
  kubernetesLabels: Record<string, string>;

  @Column({ type: "jsonb", default: "[]" })
  tags: string[];

  @Column({ type: "jsonb", nullable: true })
  metadata: Record<string, unknown>;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @Column({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;
}

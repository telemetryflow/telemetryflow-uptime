import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  OneToMany,
} from "typeorm";
import { KubernetesNodeEntity } from "./KubernetesNode.entity";
import { KubernetesNamespaceEntity } from "./KubernetesNamespace.entity";
import { KubernetesPodEntity } from "./KubernetesPod.entity";

@Entity("kubernetes_clusters")
@Index(["organizationId", "deletedAt"])
@Index(["name", "organizationId", "deletedAt"])
@Index(["provider", "organizationId", "deletedAt"])
@Index(["status", "organizationId", "deletedAt"])
export class KubernetesClusterEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({
    type: "varchar",
    length: 255,
    nullable: true,
    name: "display_name",
  })
  displayName: string;

  @Column({
    type: "varchar",
    length: 500,
    nullable: true,
    name: "api_server_url",
  })
  apiServerUrl: string;

  @Column({ type: "varchar", length: 50, nullable: true })
  version: string;

  @Column({ type: "varchar", length: 50 })
  provider: string;

  @Column({ type: "varchar", length: 50, nullable: true })
  region: string;

  @Column({ type: "varchar", length: 20, default: "unknown" })
  status: string;

  @Column({ type: "integer", default: 0, name: "node_count" })
  nodeCount: number;

  @Column({ type: "integer", default: 0, name: "pod_count" })
  podCount: number;

  @Column({ type: "integer", default: 0, name: "namespace_count" })
  namespaceCount: number;

  @Column({ type: "jsonb", default: {} })
  labels: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  annotations: Record<string, string>;

  @Column({ type: "uuid", name: "organization_id" })
  organizationId: string;

  @Column({ type: "uuid", nullable: true, name: "workspace_id" })
  workspaceId: string;

  @Column({ type: "uuid", nullable: true, name: "tenant_id" })
  tenantId: string;

  /**
   * The API Key UUID bound to this cluster.
   * Used by the TFO Agent to authenticate ingestion calls.
   * Nullable — clusters without a bound key fall back to org-level key lookup.
   * No hard FK so the key can be rotated/deleted without cascading cluster deletion.
   */
  @Column({ type: "uuid", nullable: true, name: "api_key_id" })
  apiKeyId: string;

  /** Agent HTTP API endpoint URL for real-time queries (Phase 2) */
  @Column({ type: "varchar", length: 500, nullable: true, name: "agent_endpoint" })
  agentEndpoint: string;

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;

  @DeleteDateColumn({ type: "timestamp", name: "deleted_at", nullable: true })
  deletedAt: Date;

  @OneToMany(() => KubernetesNodeEntity, (node) => node.cluster)
  nodes: KubernetesNodeEntity[];

  @OneToMany(() => KubernetesNamespaceEntity, (ns) => ns.cluster)
  namespaces: KubernetesNamespaceEntity[];

  @OneToMany(() => KubernetesPodEntity, (pod) => pod.cluster)
  pods: KubernetesPodEntity[];
}

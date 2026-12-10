import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
} from "typeorm";

/**
 * A Kubernetes NetworkPolicy (one row per policy/namespace).
 * Populated by the agent's resource collector; seeded for demo.
 */
@Entity("k8s_network_policies")
@Unique(["clusterId", "namespace", "name"])
@Index(["organizationId"])
@Index(["clusterId"])
export class KubernetesNetworkPolicyEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "cluster_id", length: 255 })
  clusterId: string;

  @Column({ length: 255 })
  name: string;

  @Column({ length: 255 })
  namespace: string;

  /** Rendered podSelector, e.g. "app: api-gateway" (empty = all pods). */
  @Column({ name: "pod_selector", type: "text", default: "" })
  podSelector: string;

  /** Ingress,Egress (comma-joined policyTypes). */
  @Column({ name: "policy_types", length: 100, default: "" })
  policyTypes: string;

  @Column({ name: "ingress_rules", type: "int", default: 0 })
  ingressRules: number;

  @Column({ name: "egress_rules", type: "int", default: 0 })
  egressRules: number;

  /** active | inactive */
  @Column({ length: 20, default: "active" })
  status: string;

  /** Free-form detail payload (raw ingress/egress rule specs) for the drawer. */
  @Column({ type: "jsonb", nullable: true })
  spec: Record<string, unknown> | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}

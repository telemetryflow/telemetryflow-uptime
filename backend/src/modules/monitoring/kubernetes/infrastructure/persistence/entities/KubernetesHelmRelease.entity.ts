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
 * A Helm release installed in a cluster (one row per release/namespace).
 * Populated by the agent's Helm collector; seeded for demo.
 */
@Entity("k8s_helm_releases")
@Unique(["clusterId", "namespace", "name"])
@Index(["organizationId"])
@Index(["clusterId"])
export class KubernetesHelmReleaseEntity {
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

  @Column({ length: 255 })
  chart: string;

  @Column({ length: 100, default: "" })
  version: string;

  @Column({ name: "app_version", length: 100, default: "" })
  appVersion: string;

  /** deployed | failed | pending | superseded | uninstalling */
  @Column({ length: 50, default: "deployed" })
  status: string;

  @Column({ type: "int", default: 1 })
  revision: number;

  @Column({ type: "text", default: "" })
  notes: string;

  @Column({ name: "updated_at_helm", type: "timestamptz", nullable: true })
  updatedAtHelm: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}

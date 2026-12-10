import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
} from "typeorm";
import {
  DeploymentProvider,
  DeploymentStatusValue,
  DEPLOYMENT_PROVIDERS,
  DEPLOYMENT_STATUSES,
} from "../../../domain/types";

/**
 * deployments — the current, mutable state of one deployment, keyed by
 * `(tenant_id, provider, external_id)` (guidelines §2). Status transitions are
 * also appended to ClickHouse `deployment_events` for markers + DORA. The
 * provider/status vocabularies come from the domain (single source of truth).
 */
@Entity("deployments")
@Unique(["tenantId", "provider", "externalId"])
@Index(["tenantId", "projectId", "service", "startedAt"])
@Index(["tenantId", "service", "version"])
export class DeploymentEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "tenant_id", type: "uuid" })
  tenantId: string;

  @Column({ name: "workspace_id", type: "uuid" })
  workspaceId: string;

  @Column({ name: "project_id", type: "uuid" })
  projectId: string;

  @Column({ type: "enum", enum: [...DEPLOYMENT_PROVIDERS], enumName: "deployment_provider" })
  provider: DeploymentProvider;

  @Column({ name: "external_id", type: "text" })
  externalId: string;

  @Column({ type: "text" })
  service: string;

  @Column({ type: "text" })
  version: string;

  @Column({ type: "text", default: "production" })
  environment: string;

  @Column({ type: "enum", enum: [...DEPLOYMENT_STATUSES], enumName: "deployment_status", default: "queued" })
  status: DeploymentStatusValue;

  @Column({ name: "commit_sha", type: "text", nullable: true })
  commitSha: string | null;

  @Column({ name: "commit_ref", type: "text", nullable: true })
  commitRef: string | null;

  @Column({ name: "actor_hash", type: "text", nullable: true })
  actorHash: string | null;

  @Column({ type: "text", nullable: true })
  url: string | null;

  @Column({ name: "started_at", type: "timestamptz", nullable: true })
  startedAt: Date | null;

  @Column({ name: "finished_at", type: "timestamptz", nullable: true })
  finishedAt: Date | null;

  @Column({ type: "jsonb", default: () => "'{}'" })
  metadata: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}

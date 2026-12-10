import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
} from "typeorm";

/**
 * error_sentry_integrations — per-tenant/workspace Sentry Integration wiring
 * (spec §14.2). Holds the webhook signing secret and the Sentry-project -> TFO
 * error_projects.id map. The secret is never exposed by the read API.
 */
@Entity("error_sentry_integrations")
@Unique(["tenantId", "workspaceId"])
@Index(["enabled"])
export class ErrorSentryIntegrationEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "tenant_id", type: "uuid" })
  tenantId: string;

  @Column({ name: "workspace_id", type: "uuid" })
  workspaceId: string;

  @Column({ name: "sentry_org_slug", type: "text", nullable: true })
  sentryOrgSlug: string | null;

  @Column({ name: "sentry_base_url", type: "text", nullable: true })
  sentryBaseUrl: string | null;

  @Column({ name: "webhook_secret", type: "text" })
  webhookSecret: string;

  @Column({ name: "project_map", type: "jsonb", default: () => "'{}'" })
  projectMap: Record<string, string>;

  @Column({ type: "boolean", default: false })
  enabled: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}

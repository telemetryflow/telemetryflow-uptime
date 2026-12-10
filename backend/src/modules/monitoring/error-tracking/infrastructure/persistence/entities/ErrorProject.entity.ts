import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  Unique,
} from "typeorm";

/**
 * error_projects — a service + environment pair within one workspace/tenant
 * (spec §6.3). Owns the DSN public key and per-project grouping/sampling
 * settings.
 */
@Entity("error_projects")
@Unique(["tenantId", "workspaceId", "service", "environment"])
@Index(["tenantId"])
export class ErrorProjectEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "tenant_id", type: "uuid" })
  tenantId: string;

  @Column({ name: "workspace_id", type: "uuid" })
  workspaceId: string;

  @Column({ type: "text" })
  service: string;

  @Column({ type: "text", default: "production" })
  environment: string;

  @Column({ name: "sentry_public_key", type: "text", nullable: true, unique: true })
  sentryPublicKey: string | null;

  @Column({ type: "jsonb", default: () => "'{}'" })
  settings: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}

import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

/**
 * NotificationTemplate Entity
 *
 * Stores reusable notification templates (email, slack, webhook)
 * with Handlebars template content and variable definitions.
 * Supports both system-level templates (organization_id is null)
 * and organization-specific custom templates.
 */
@Entity("notification_templates")
@Index(["organizationId", "name"], { unique: true })
@Index(["organizationId", "type"])
@Index(["isSystem"])
export class NotificationTemplateEntity {
  @PrimaryColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid", nullable: true })
  @Index()
  organizationId: string | null;

  @Column({ length: 255 })
  name: string;

  /** Stable catalog identifier (e.g. `welcome`, `password-reset`). */
  @Column({ name: "template_key", length: 120, nullable: true })
  @Index()
  templateKey: string | null;

  /** Delivery channel: email | slack | webhook. */
  @Column({ length: 20 })
  type: string;

  /** Catalog grouping: auth | security | alert | uptime | report | billing. */
  @Column({ length: 40, default: "auth" })
  @Index()
  category: string;

  @Column({ length: 500 })
  subject: string;

  @Column({ type: "text" })
  body: string;

  @Column({ type: "jsonb", default: [] })
  variables: string[];

  @Column({ name: "is_system", default: false })
  isSystem: boolean;

  @Column({ name: "is_default", default: false })
  isDefault: boolean;

  @Column({ default: true })
  enabled: boolean;

  @Column({ length: 10, default: "en" })
  locale: string;

  @Column({ name: "updated_by", length: 255, nullable: true })
  updatedBy: string | null;

  @Column({ name: "times_sent", type: "int", default: 0 })
  timesSent: number;

  @Column({ name: "last_sent_at", type: "timestamptz", nullable: true })
  lastSentAt: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}

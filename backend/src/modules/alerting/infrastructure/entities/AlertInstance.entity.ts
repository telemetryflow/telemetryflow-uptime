import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

@Entity("alert_instances")
@Index(["organizationId", "status"])
@Index(["alertRuleId", "status"])
@Index(["fingerprint"], { unique: true, where: "status != 'resolved'" })
export class AlertInstanceEntity {
  @PrimaryColumn("uuid")
  id: string;

  @Column({ name: "alert_rule_id", type: "uuid" })
  @Index()
  alertRuleId: string;

  @Column({ name: "organization_id", type: "uuid" })
  @Index()
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string | null;

  @Column({ length: 20, default: "firing" })
  status: string;

  @Column({ length: 20, default: "warning" })
  severity: string;

  /**
   * Response priority (P1-P5), snapshot of the rule priority at fire time.
   */
  @Column({ length: 3, default: "P3" })
  priority: string;

  @Column({ length: 255 })
  title: string;

  @Column({ type: "text" })
  description: string;

  /**
   * Short human caption (snapshot of rule caption at fire time).
   */
  @Column({ type: "text", nullable: true })
  caption: string | null;

  /**
   * Structured response policy snapshot: { name, description?, runbookUrl? }.
   */
  @Column({ type: "jsonb", nullable: true })
  policy: { name: string; description?: string; runbookUrl?: string } | null;

  /**
   * Resources impacted at fire time.
   */
  @Column({
    name: "impacted_resources",
    type: "jsonb",
    default: [],
  })
  impactedResources: string[];

  /**
   * Comprehensive metadata tags snapshot.
   */
  @Column({ type: "jsonb", default: [] })
  tags: Array<{ key: string; value: string; category: string }>;

  /**
   * Snapshot of the triggering query string.
   */
  @Column({ type: "text", nullable: true })
  query: string | null;

  @Column({
    name: "query_language",
    length: 20,
    nullable: true,
  })
  queryLanguage: string | null;

  /**
   * URL to the generated snapshot image artifact (SVG).
   */
  @Column({
    name: "snapshot_url",
    length: 500,
    nullable: true,
  })
  snapshotUrl: string | null;

  /**
   * Snapshot artifact status: present | cleaned | failed.
   */
  @Column({
    name: "snapshot_status",
    length: 10,
    nullable: true,
  })
  snapshotStatus: string | null;

  @Column({
    name: "snapshot_generated_at",
    type: "timestamptz",
    nullable: true,
  })
  snapshotGeneratedAt: Date | null;

  /**
   * Raw renderer input (JSON) captured at generation time, used to reproduce
   * the snapshot image after the SVG file is cleaned up. Survives cleanup.
   */
  @Column({
    name: "snapshot_metadata",
    type: "jsonb",
    nullable: true,
  })
  snapshotMetadata: Record<string, unknown> | null;

  @Column({ name: "current_value", type: "double precision" })
  currentValue: number;

  @Column({ type: "double precision" })
  threshold: number;

  /**
   * Rolling per-evaluation value history powering the snapshot trend chart.
   */
  @Column({ name: "value_history", type: "jsonb", default: [] })
  valueHistory: { ts: string; value: number }[];

  @Column({ type: "jsonb", default: {} })
  labels: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  annotations: Record<string, string>;

  @Column({ name: "starts_at", type: "timestamptz" })
  startsAt: Date;

  @Column({ name: "ends_at", type: "timestamptz", nullable: true })
  endsAt: Date | null;

  @Column({ name: "acknowledged_at", type: "timestamptz", nullable: true })
  acknowledgedAt: Date | null;

  @Column({ name: "acknowledged_by", type: "uuid", nullable: true })
  acknowledgedBy: string | null;

  @Column({ name: "acknowledge_comment", type: "text", nullable: true })
  acknowledgeComment: string | null;

  @Column({ name: "resolved_at", type: "timestamptz", nullable: true })
  resolvedAt: Date | null;

  @Column({ name: "resolved_by", length: 100, nullable: true })
  resolvedBy: string | null;

  @Column({ type: "text", nullable: true })
  resolution: string | null;

  @Column({ name: "notifications_sent", type: "jsonb", default: [] })
  notificationsSent: string[];

  @Column({ length: 255 })
  fingerprint: string;

  @Column({ name: "silenced_until", type: "timestamptz", nullable: true })
  silencedUntil: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}

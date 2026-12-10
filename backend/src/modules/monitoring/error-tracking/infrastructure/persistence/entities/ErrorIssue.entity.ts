import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  Unique,
} from "typeorm";

/** Issue lifecycle states (spec §6.3 issue_state enum). */
export enum IssueState {
  UNRESOLVED = "unresolved",
  RESOLVED = "resolved",
  IGNORED = "ignored",
  REGRESSED = "regressed",
  ARCHIVED = "archived",
}

/**
 * error_issues — a group of events sharing a fingerprint, with mutable state,
 * assignee, priority and first/last release (spec §6.3). ClickHouse holds the
 * event-volume aggregates; this row holds state changed by user actions.
 */
@Entity("error_issues")
@Unique(["projectId", "shortId"])
@Index(["tenantId", "projectId", "state", "updatedAt"])
export class ErrorIssueEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "tenant_id", type: "uuid" })
  tenantId: string;

  @Column({ name: "project_id", type: "uuid" })
  projectId: string;

  @Column({ name: "short_id", type: "text" })
  shortId: string;

  @Column({ type: "text" })
  title: string;

  @Column({ type: "text", nullable: true })
  culprit: string | null;

  @Column({ type: "text" })
  level: string;

  @Column({ type: "enum", enum: IssueState, default: IssueState.UNRESOLVED })
  state: IssueState;

  @Column({ type: "text", nullable: true })
  substatus: string | null;

  @Column({ name: "assignee_id", type: "uuid", nullable: true })
  assigneeId: string | null;

  @Column({ name: "assignee_team_id", type: "uuid", nullable: true })
  assigneeTeamId: string | null;

  @Column({ type: "text", nullable: true, default: "medium" })
  priority: string | null;

  @Column({ name: "resolved_in_release", type: "text", nullable: true })
  resolvedInRelease: string | null;

  @Column({ name: "resolved_at", type: "timestamptz", nullable: true })
  resolvedAt: Date | null;

  @Column({ name: "ignore_until", type: "timestamptz", nullable: true })
  ignoreUntil: Date | null;

  @Column({ name: "ignore_until_count", type: "integer", nullable: true })
  ignoreUntilCount: number | null;

  @Column({ name: "first_release", type: "text", nullable: true })
  firstRelease: string | null;

  @Column({ name: "external_links", type: "jsonb", default: () => "'[]'" })
  externalLinks: unknown[];

  @Column({ name: "ai_summary", type: "text", nullable: true })
  aiSummary: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}

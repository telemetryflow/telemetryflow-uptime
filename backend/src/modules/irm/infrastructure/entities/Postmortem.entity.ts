import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";
import {
  PostmortemActionItem,
  PostmortemTimelineEntry,
} from "../../domain/aggregates/Postmortem";

@Entity("postmortems")
@Index("IDX_postmortems_org_status", ["organizationId", "status"])
@Index("IDX_postmortems_org_fingerprint", ["organizationId", "fingerprint"])
@Index("UQ_postmortems_incident", ["incidentId"], {
  unique: true,
  where: "deleted_at IS NULL",
})
export class PostmortemEntity {
  @PrimaryColumn("uuid")
  id: string;

  /** FK → alert_instances.id (one live postmortem per incident). */
  @Column({ name: "incident_id", type: "uuid" })
  incidentId: string;

  @Column({ name: "organization_id", type: "uuid" })
  @Index()
  organizationId: string;

  /**
   * Alert fingerprint of the source incident. Stable across repeated firings,
   * so Sync RCA can fall back to matching a completed RCA by fingerprint when
   * the per-firing incident_id differs. Nullable for legacy rows.
   */
  @Column({ type: "varchar", length: 255, nullable: true })
  fingerprint: string | null;

  @Column({ length: 255 })
  title: string;

  /** draft | in_review | published */
  @Column({ length: 20, default: "draft" })
  status: string;

  @Column({ type: "text", nullable: true })
  summary: string | null;

  /** What was affected (business/system impact). */
  @Column({ type: "text", nullable: true })
  impact: string | null;

  /** How the incident was detected. */
  @Column({ type: "text", nullable: true })
  detection: string | null;

  /** What was done to respond/mitigate. */
  @Column({ type: "text", nullable: true })
  response: string | null;

  @Column({ type: "jsonb", default: [] })
  timeline: PostmortemTimelineEntry[];

  /** Synced from the linked RcaAnalysis. */
  @Column({ name: "root_cause", type: "text", nullable: true })
  rootCause: string | null;

  @Column({ name: "lessons_learned", type: "text", nullable: true })
  lessonsLearned: string | null;

  @Column({ name: "action_items", type: "jsonb", default: [] })
  actionItems: PostmortemActionItem[];

  /** FK → rca_analyses.id (optional link). */
  @Column({ name: "rca_analysis_id", type: "uuid", nullable: true })
  rcaAnalysisId: string | null;

  @Column({ name: "created_by_id", type: "uuid" })
  createdById: string;

  @Column({ name: "reviewed_by_id", type: "uuid", nullable: true })
  reviewedById: string | null;

  @Column({ name: "published_at", type: "timestamptz", nullable: true })
  publishedAt: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", nullable: true })
  deletedAt: Date | null;
}

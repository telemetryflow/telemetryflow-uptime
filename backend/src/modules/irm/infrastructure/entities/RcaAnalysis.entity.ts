import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("rca_analyses")
@Index("IDX_rca_analyses_org_incident", ["organizationId", "incidentId"])
@Index("UQ_rca_analyses_incident_completed", ["incidentId"], {
  unique: true,
  where: "status = 'completed' AND deleted_at IS NULL",
})
export class RcaAnalysisEntity {
  @PrimaryColumn("uuid")
  id: string;

  /** FK → alert_instances.id */
  @Column({ name: "incident_id", type: "uuid" })
  @Index()
  incidentId: string;

  /** Alert fingerprint — RCAs are deduped by this so identical alerts share one. */
  @Column({ type: "varchar", length: 255, nullable: true })
  fingerprint: string | null;

  @Column({ name: "organization_id", type: "uuid" })
  @Index()
  organizationId: string;

  /** pending | generating | completed | failed */
  @Column({ length: 20, default: "pending" })
  status: string;

  /** auto | manual */
  @Column({ name: "analysis_type", length: 10, default: "manual" })
  analysisType: string;

  /** Markdown analysis content. */
  @Column({ type: "text", nullable: true })
  content: string | null;

  @Column({ length: 100, nullable: true })
  model: string | null;

  @Column({ name: "prompt_tokens", type: "int", nullable: true })
  promptTokens: number | null;

  @Column({ name: "completion_tokens", type: "int", nullable: true })
  completionTokens: number | null;

  @Column({ type: "text", nullable: true })
  error: string | null;

  @Column({ name: "generated_at", type: "timestamptz", nullable: true })
  generatedAt: Date | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", nullable: true })
  deletedAt: Date | null;
}

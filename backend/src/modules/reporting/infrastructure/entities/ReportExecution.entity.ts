import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  Index,
} from "typeorm";

@Entity("report_executions")
@Index(["organizationId", "status"])
@Index(["reportDefinitionId", "createdAt"])
@Index(["organizationId", "createdAt"])
export class ReportExecutionEntity {
  @PrimaryColumn("uuid")
  id: string;

  @Column({ name: "report_definition_id", type: "uuid" })
  @Index()
  reportDefinitionId: string;

  @Column({ name: "organization_id", type: "uuid" })
  @Index()
  organizationId: string;

  @Column({ length: 20, default: "pending" })
  status: string;

  @Column({ name: "period_start", type: "timestamptz" })
  periodStart: Date;

  @Column({ name: "period_end", type: "timestamptz" })
  periodEnd: Date;

  @Column({ type: "jsonb", nullable: true })
  result: Record<string, unknown> | null;

  @Column({ type: "jsonb", nullable: true })
  summary: Record<string, unknown> | null;

  @Column({ type: "text", nullable: true })
  error: string | null;

  @Column({ name: "execution_time_ms", type: "integer", nullable: true })
  executionTimeMs: number | null;

  @Column({ name: "triggered_by", length: 20, default: "manual" })
  triggeredBy: string;

  @Column({ name: "triggered_by_user", type: "uuid", nullable: true })
  triggeredByUser: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}

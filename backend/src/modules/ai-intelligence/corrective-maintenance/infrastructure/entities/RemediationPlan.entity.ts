import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  OneToMany,
} from "typeorm";
import { RemediationActionEntity } from "./RemediationAction.entity";

@Entity("remediation_plans")
@Index("idx_remediation_plans_org_status", ["organizationId", "status"])
@Index("idx_remediation_plans_org_trigger_source", ["organizationId", "triggerSourceId"])
export class RemediationPlanEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId?: string;

  @Column({ name: "trigger_type", type: "varchar", length: 20 })
  triggerType: string;

  @Column({ name: "trigger_source_id", type: "uuid", nullable: true })
  triggerSourceId?: string;

  @Column({ name: "trigger_context", type: "jsonb", nullable: true })
  triggerContext?: Record<string, unknown>;

  @Column({ type: "varchar", length: 500 })
  title: string;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ name: "root_cause_hypothesis", type: "text", nullable: true })
  rootCauseHypothesis?: string;

  @Column({ name: "risk_level", type: "varchar", length: 10, default: "medium" })
  riskLevel: string;

  @Column({ type: "varchar", length: 20, default: "proposed" })
  status: string;

  @Column({ name: "llm_provider_id", type: "varchar", length: 100, nullable: true })
  llmProviderId?: string;

  @Column({ name: "llm_model", type: "varchar", length: 100, nullable: true })
  llmModel?: string;

  @Column({ name: "llm_tokens_used", type: "int", nullable: true })
  llmTokensUsed?: number;

  @Column({ name: "llm_latency_ms", type: "int", nullable: true })
  llmLatencyMs?: number;

  @Column({ name: "approved_by", type: "uuid", nullable: true })
  approvedBy?: string;

  @Column({ name: "approved_at", type: "timestamptz", nullable: true })
  approvedAt?: Date;

  @Column({ name: "rejected_by", type: "uuid", nullable: true })
  rejectedBy?: string;

  @Column({ name: "rejected_at", type: "timestamptz", nullable: true })
  rejectedAt?: Date;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt?: Date;

  @Column({ name: "failed_at", type: "timestamptz", nullable: true })
  failedAt?: Date;

  @Column({ name: "failure_reason", type: "text", nullable: true })
  failureReason?: string;

  @Column({ name: "notify_on_create", type: "boolean", default: true })
  notifyOnCreate: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt?: Date;

  @OneToMany(() => RemediationActionEntity, (a) => a.plan, { cascade: true, eager: false })
  actions?: RemediationActionEntity[];
}

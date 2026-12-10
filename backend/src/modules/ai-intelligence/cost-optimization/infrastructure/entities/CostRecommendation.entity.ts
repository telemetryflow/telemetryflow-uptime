import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("cost_recommendations")
@Index("idx_cost_recommendations_org_category", ["organizationId", "category"])
@Index("idx_cost_recommendations_org_status", ["organizationId", "status"])
export class CostRecommendationEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId?: string;

  @Column({ type: "varchar", length: 30 })
  category: string;

  @Column({ type: "varchar", length: 500 })
  title: string;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({
    name: "estimated_monthly_savings",
    type: "decimal",
    precision: 14,
    scale: 2,
    nullable: true,
  })
  estimatedMonthlySavings?: number;

  @Column({
    name: "confidence_score",
    type: "decimal",
    precision: 3,
    scale: 2,
    nullable: true,
  })
  confidenceScore?: number;

  @Column({ type: "varchar", length: 30, nullable: true })
  provider?: string;

  @Column({ name: "affected_resources", type: "jsonb", default: [] })
  affectedResources: Record<string, any>[];

  @Column({ type: "varchar", length: 20, default: "open" })
  status: string;

  @Column({ name: "llm_analysis_id", type: "uuid", nullable: true })
  llmAnalysisId?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt?: Date;
}

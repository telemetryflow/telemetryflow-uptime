import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("cost_budgets")
@Index("idx_cost_budgets_org_period", ["organizationId", "period"])
@Index("idx_cost_budgets_org_status", ["organizationId", "status"])
export class CostBudgetEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId?: string;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({ type: "decimal", precision: 14, scale: 2 })
  amount: number;

  @Column({ type: "varchar", length: 3, default: "USD" })
  currency: string;

  @Column({ type: "varchar", length: 20 })
  period: string;

  @Column({ type: "jsonb", default: {} })
  scope: Record<string, any>;

  @Column({
    type: "jsonb",
    default: [
      { level: "warning", percentage: 80 },
      { level: "critical", percentage: 100 },
    ],
  })
  thresholds: { level: string; percentage: number }[];

  @Column({ type: "varchar", length: 20, default: "ok" })
  status: string;

  @Column({
    name: "current_spend",
    type: "decimal",
    precision: 14,
    scale: 2,
    default: 0,
  })
  currentSpend: number;

  @Column({ name: "last_evaluated_at", type: "timestamptz", nullable: true })
  lastEvaluatedAt?: Date;

  @Column({ name: "is_enabled", type: "boolean", default: true })
  isEnabled: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt?: Date;
}

import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { RemediationPlanEntity } from "./RemediationPlan.entity";

@Entity("remediation_actions")
@Index("idx_remediation_actions_plan_seq", ["planId", "sequenceOrder"])
export class RemediationActionEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "plan_id", type: "uuid" })
  planId: string;

  @Column({ name: "sequence_order", type: "int" })
  sequenceOrder: number;

  @Column({ name: "action_type", type: "varchar", length: 30 })
  actionType: string;

  @Column({ type: "varchar", length: 500 })
  title: string;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ type: "jsonb", nullable: true, default: {} })
  parameters?: Record<string, unknown>;

  @Column({ type: "varchar", length: 20, default: "pending" })
  status: string;

  @Column({ name: "started_at", type: "timestamptz", nullable: true })
  startedAt?: Date;

  @Column({ name: "completed_at", type: "timestamptz", nullable: true })
  completedAt?: Date;

  @Column({ name: "failure_reason", type: "text", nullable: true })
  failureReason?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @ManyToOne(() => RemediationPlanEntity, (p) => p.actions, { onDelete: "CASCADE" })
  @JoinColumn({ name: "plan_id" })
  plan?: RemediationPlanEntity;
}

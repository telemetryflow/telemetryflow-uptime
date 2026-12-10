import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";
import {
  PlanType,
  BillingCycle,
  PlanFeature,
  PlanPricing,
} from "../../../domain/aggregates/Plan";

@Entity("plans")
@Index(["type"], { unique: true })
@Index(["isActive"])
@Index(["isDefault"])
export class PlanEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ length: 100 })
  name: string;

  @Column({ type: "enum", enum: PlanType })
  type: PlanType;

  @Column({ type: "text", nullable: true })
  description: string;

  @Column({ type: "jsonb", default: "[]" })
  features: PlanFeature[];

  @Column({ type: "jsonb", default: "[]" })
  pricing: PlanPricing[];

  @Column({ name: "is_active", default: true })
  isActive: boolean;

  @Column({ name: "is_default", default: false })
  isDefault: boolean;

  @Column({ name: "sort_order", default: 0 })
  sortOrder: number;

  @Column({ name: "trial_days", default: 0 })
  trialDays: number;

  @Column({ type: "jsonb", nullable: true })
  metadata: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;
}

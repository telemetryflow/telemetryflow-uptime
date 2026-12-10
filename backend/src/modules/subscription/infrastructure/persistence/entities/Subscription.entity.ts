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
import { SubscriptionStatus } from "../../../domain/aggregates/Subscription";
import { PlanType, BillingCycle } from "../../../domain/aggregates/Plan";
import { PlanEntity } from "./Plan.entity";

@Entity("subscriptions")
@Index(["organizationId"], { unique: true })
@Index(["planId"])
@Index(["status"])
@Index(["stripeSubscriptionId"])
@Index(["currentPeriodEnd"])
export class SubscriptionEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "plan_id", type: "uuid" })
  planId: string;

  @ManyToOne(() => PlanEntity)
  @JoinColumn({ name: "plan_id" })
  plan: PlanEntity;

  @Column({ name: "plan_type", type: "enum", enum: PlanType })
  planType: PlanType;

  @Column({
    type: "enum",
    enum: SubscriptionStatus,
    default: SubscriptionStatus.ACTIVE,
  })
  status: SubscriptionStatus;

  @Column({ name: "billing_cycle", type: "enum", enum: BillingCycle })
  billingCycle: BillingCycle;

  @Column({ name: "current_period_start", type: "timestamptz" })
  currentPeriodStart: Date;

  @Column({ name: "current_period_end", type: "timestamptz" })
  currentPeriodEnd: Date;

  @Column({ name: "trial_start", type: "timestamptz", nullable: true })
  trialStart: Date;

  @Column({ name: "trial_end", type: "timestamptz", nullable: true })
  trialEnd: Date;

  @Column({ name: "canceled_at", type: "timestamptz", nullable: true })
  canceledAt: Date;

  @Column({ name: "cancel_at_period_end", default: false })
  cancelAtPeriodEnd: boolean;

  @Column({ name: "paused_at", type: "timestamptz", nullable: true })
  pausedAt: Date;

  @Column({ name: "resume_at", type: "timestamptz", nullable: true })
  resumeAt: Date;

  @Column({ default: 1 })
  quantity: number;

  @Column({ name: "stripe_subscription_id", nullable: true })
  stripeSubscriptionId: string;

  @Column({ name: "stripe_customer_id", nullable: true })
  stripeCustomerId: string;

  @Column({ type: "jsonb", nullable: true })
  metadata: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;
}

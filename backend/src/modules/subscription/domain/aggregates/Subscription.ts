/**
 * Subscription Aggregate
 * Represents an organization's subscription to a plan
 */

import { BillingCycle, PlanType } from './Plan';

export enum SubscriptionStatus {
  ACTIVE = 'active',
  TRIALING = 'trialing',
  PAST_DUE = 'past_due',
  CANCELED = 'canceled',
  UNPAID = 'unpaid',
  PAUSED = 'paused',
}

export interface SubscriptionProps {
  id: string;
  organizationId: string;
  planId: string;
  planType: PlanType;
  status: SubscriptionStatus;
  billingCycle: BillingCycle;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  trialStart?: Date;
  trialEnd?: Date;
  canceledAt?: Date;
  cancelAtPeriodEnd: boolean;
  pausedAt?: Date;
  resumeAt?: Date;
  quantity: number;
  stripeSubscriptionId?: string;
  stripeCustomerId?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export class Subscription {
  private props: SubscriptionProps;

  private constructor(props: SubscriptionProps) {
    this.props = props;
  }

  // Factory method
  static create(
    props: Omit<SubscriptionProps, 'createdAt' | 'updatedAt' | 'status'> & { status?: SubscriptionStatus },
  ): Subscription {
    const now = new Date();
    const status = props.trialEnd && props.trialEnd > now ? SubscriptionStatus.TRIALING : SubscriptionStatus.ACTIVE;

    return new Subscription({
      ...props,
      status: props.status || status,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: SubscriptionProps): Subscription {
    return new Subscription(props);
  }

  // Getters
  get id(): string {
    return this.props.id;
  }

  get organizationId(): string {
    return this.props.organizationId;
  }

  get planId(): string {
    return this.props.planId;
  }

  get planType(): PlanType {
    return this.props.planType;
  }

  get status(): SubscriptionStatus {
    return this.props.status;
  }

  get billingCycle(): BillingCycle {
    return this.props.billingCycle;
  }

  get currentPeriodStart(): Date {
    return this.props.currentPeriodStart;
  }

  get currentPeriodEnd(): Date {
    return this.props.currentPeriodEnd;
  }

  get trialStart(): Date | undefined {
    return this.props.trialStart;
  }

  get trialEnd(): Date | undefined {
    return this.props.trialEnd;
  }

  get canceledAt(): Date | undefined {
    return this.props.canceledAt;
  }

  get cancelAtPeriodEnd(): boolean {
    return this.props.cancelAtPeriodEnd;
  }

  get pausedAt(): Date | undefined {
    return this.props.pausedAt;
  }

  get resumeAt(): Date | undefined {
    return this.props.resumeAt;
  }

  get quantity(): number {
    return this.props.quantity;
  }

  get stripeSubscriptionId(): string | undefined {
    return this.props.stripeSubscriptionId;
  }

  get stripeCustomerId(): string | undefined {
    return this.props.stripeCustomerId;
  }

  get metadata(): Record<string, unknown> | undefined {
    return this.props.metadata;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  // Business methods
  isActive(): boolean {
    return this.props.status === SubscriptionStatus.ACTIVE || this.props.status === SubscriptionStatus.TRIALING;
  }

  isTrialing(): boolean {
    return this.props.status === SubscriptionStatus.TRIALING;
  }

  isCanceled(): boolean {
    return this.props.status === SubscriptionStatus.CANCELED;
  }

  isPastDue(): boolean {
    return this.props.status === SubscriptionStatus.PAST_DUE;
  }

  isPaused(): boolean {
    return this.props.status === SubscriptionStatus.PAUSED;
  }

  getDaysRemainingInTrial(): number {
    if (!this.props.trialEnd) return 0;
    const now = new Date();
    const diff = this.props.trialEnd.getTime() - now.getTime();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  getDaysRemainingInPeriod(): number {
    const now = new Date();
    const diff = this.props.currentPeriodEnd.getTime() - now.getTime();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  canUpgrade(): boolean {
    return this.isActive() && !this.props.cancelAtPeriodEnd;
  }

  canDowngrade(): boolean {
    return this.isActive() && !this.props.cancelAtPeriodEnd;
  }

  canCancel(): boolean {
    return this.isActive() || this.isPastDue();
  }

  canPause(): boolean {
    return this.isActive() && this.props.planType !== PlanType.FREE;
  }

  canResume(): boolean {
    return this.isPaused();
  }

  // Mutations
  activate(): void {
    this.props.status = SubscriptionStatus.ACTIVE;
    this.props.pausedAt = undefined;
    this.props.resumeAt = undefined;
    this.props.updatedAt = new Date();
  }

  convertFromTrial(): void {
    if (this.isTrialing()) {
      this.props.status = SubscriptionStatus.ACTIVE;
      this.props.trialEnd = undefined;
      this.props.updatedAt = new Date();
    }
  }

  markPastDue(): void {
    this.props.status = SubscriptionStatus.PAST_DUE;
    this.props.updatedAt = new Date();
  }

  markUnpaid(): void {
    this.props.status = SubscriptionStatus.UNPAID;
    this.props.updatedAt = new Date();
  }

  cancel(immediate: boolean = false): void {
    this.props.canceledAt = new Date();
    this.props.cancelAtPeriodEnd = !immediate;
    if (immediate) {
      this.props.status = SubscriptionStatus.CANCELED;
    }
    this.props.updatedAt = new Date();
  }

  reactivate(): void {
    if (this.props.cancelAtPeriodEnd && this.props.status !== SubscriptionStatus.CANCELED) {
      this.props.canceledAt = undefined;
      this.props.cancelAtPeriodEnd = false;
      this.props.updatedAt = new Date();
    }
  }

  pause(resumeAt?: Date): void {
    this.props.status = SubscriptionStatus.PAUSED;
    this.props.pausedAt = new Date();
    this.props.resumeAt = resumeAt;
    this.props.updatedAt = new Date();
  }

  resume(): void {
    if (this.isPaused()) {
      this.props.status = SubscriptionStatus.ACTIVE;
      this.props.pausedAt = undefined;
      this.props.resumeAt = undefined;
      this.props.updatedAt = new Date();
    }
  }

  changePlan(planId: string, planType: PlanType): void {
    this.props.planId = planId;
    this.props.planType = planType;
    this.props.updatedAt = new Date();
  }

  changeBillingCycle(billingCycle: BillingCycle): void {
    this.props.billingCycle = billingCycle;
    this.props.updatedAt = new Date();
  }

  updateQuantity(quantity: number): void {
    this.props.quantity = quantity;
    this.props.updatedAt = new Date();
  }

  renewPeriod(start: Date, end: Date): void {
    this.props.currentPeriodStart = start;
    this.props.currentPeriodEnd = end;
    this.props.updatedAt = new Date();
  }

  setStripeIds(subscriptionId: string, customerId: string): void {
    this.props.stripeSubscriptionId = subscriptionId;
    this.props.stripeCustomerId = customerId;
    this.props.updatedAt = new Date();
  }

  toJSON(): SubscriptionProps {
    return { ...this.props };
  }
}

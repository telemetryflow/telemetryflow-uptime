/**
 * Subscription Domain Events
 */

import { BillingCycle, PlanType } from '../aggregates/Plan';
import { SubscriptionStatus } from '../aggregates/Subscription';

export interface DomainEvent {
  eventType: string;
  aggregateId: string;
  aggregateType: string;
  occurredAt: Date;
  metadata?: Record<string, unknown>;
}

// Plan Events
export class PlanCreatedEvent implements DomainEvent {
  readonly eventType = 'plan.created';
  readonly aggregateType = 'Plan';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly name: string,
    readonly type: PlanType,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class PlanUpdatedEvent implements DomainEvent {
  readonly eventType = 'plan.updated';
  readonly aggregateType = 'Plan';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly changes: Record<string, unknown>,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class PlanActivatedEvent implements DomainEvent {
  readonly eventType = 'plan.activated';
  readonly aggregateType = 'Plan';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class PlanDeactivatedEvent implements DomainEvent {
  readonly eventType = 'plan.deactivated';
  readonly aggregateType = 'Plan';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

// Subscription Events
export class SubscriptionCreatedEvent implements DomainEvent {
  readonly eventType = 'subscription.created';
  readonly aggregateType = 'Subscription';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly planId: string,
    readonly planType: PlanType,
    readonly billingCycle: BillingCycle,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class SubscriptionActivatedEvent implements DomainEvent {
  readonly eventType = 'subscription.activated';
  readonly aggregateType = 'Subscription';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class SubscriptionTrialEndedEvent implements DomainEvent {
  readonly eventType = 'subscription.trial_ended';
  readonly aggregateType = 'Subscription';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly convertedToPaid: boolean,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class SubscriptionUpgradedEvent implements DomainEvent {
  readonly eventType = 'subscription.upgraded';
  readonly aggregateType = 'Subscription';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly previousPlanId: string,
    readonly newPlanId: string,
    readonly previousPlanType: PlanType,
    readonly newPlanType: PlanType,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class SubscriptionDowngradedEvent implements DomainEvent {
  readonly eventType = 'subscription.downgraded';
  readonly aggregateType = 'Subscription';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly previousPlanId: string,
    readonly newPlanId: string,
    readonly previousPlanType: PlanType,
    readonly newPlanType: PlanType,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class SubscriptionCanceledEvent implements DomainEvent {
  readonly eventType = 'subscription.canceled';
  readonly aggregateType = 'Subscription';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly immediate: boolean,
    readonly reason?: string,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class SubscriptionReactivatedEvent implements DomainEvent {
  readonly eventType = 'subscription.reactivated';
  readonly aggregateType = 'Subscription';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class SubscriptionPausedEvent implements DomainEvent {
  readonly eventType = 'subscription.paused';
  readonly aggregateType = 'Subscription';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly resumeAt?: Date,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class SubscriptionResumedEvent implements DomainEvent {
  readonly eventType = 'subscription.resumed';
  readonly aggregateType = 'Subscription';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class SubscriptionRenewedEvent implements DomainEvent {
  readonly eventType = 'subscription.renewed';
  readonly aggregateType = 'Subscription';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly periodStart: Date,
    readonly periodEnd: Date,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class SubscriptionPaymentFailedEvent implements DomainEvent {
  readonly eventType = 'subscription.payment_failed';
  readonly aggregateType = 'Subscription';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly attemptCount: number,
    readonly nextRetryAt?: Date,
    readonly error?: string,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

// Usage Events
export class UsageLimitApproachingEvent implements DomainEvent {
  readonly eventType = 'usage.limit_approaching';
  readonly aggregateType = 'Usage';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly metricType: string,
    readonly currentValue: number,
    readonly limit: number,
    readonly percentageUsed: number,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class UsageLimitExceededEvent implements DomainEvent {
  readonly eventType = 'usage.limit_exceeded';
  readonly aggregateType = 'Usage';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly metricType: string,
    readonly currentValue: number,
    readonly limit: number,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

// Invoice Events
export class InvoiceCreatedEvent implements DomainEvent {
  readonly eventType = 'invoice.created';
  readonly aggregateType = 'Invoice';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly subscriptionId: string,
    readonly invoiceNumber: string,
    readonly total: number,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class InvoiceFinalizedEvent implements DomainEvent {
  readonly eventType = 'invoice.finalized';
  readonly aggregateType = 'Invoice';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly invoiceNumber: string,
    readonly total: number,
    readonly dueDate: Date,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class InvoicePaidEvent implements DomainEvent {
  readonly eventType = 'invoice.paid';
  readonly aggregateType = 'Invoice';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly invoiceNumber: string,
    readonly amountPaid: number,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class InvoiceVoidedEvent implements DomainEvent {
  readonly eventType = 'invoice.voided';
  readonly aggregateType = 'Invoice';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly invoiceNumber: string,
    readonly reason?: string,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

export class InvoiceOverdueEvent implements DomainEvent {
  readonly eventType = 'invoice.overdue';
  readonly aggregateType = 'Invoice';
  readonly occurredAt = new Date();

  constructor(
    readonly aggregateId: string,
    readonly organizationId: string,
    readonly invoiceNumber: string,
    readonly amountDue: number,
    readonly daysOverdue: number,
    readonly metadata?: Record<string, unknown>,
  ) {}
}

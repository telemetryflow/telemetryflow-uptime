import { Plan, PlanType } from '../aggregates/Plan';
import { Subscription, SubscriptionStatus } from '../aggregates/Subscription';
import { Usage, UsageSnapshot, UsageMetricType } from '../aggregates/Usage';
import { Invoice, InvoiceStatus } from '../aggregates/Invoice';

/**
 * Plan Repository Interface
 */
export interface IPlanRepository {
  save(plan: Plan): Promise<void>;
  findById(id: string): Promise<Plan | null>;
  findByType(type: PlanType): Promise<Plan | null>;
  findDefault(): Promise<Plan | null>;
  findAll(onlyActive?: boolean): Promise<Plan[]>;
  delete(id: string): Promise<void>;
}

export const PLAN_REPOSITORY = Symbol('PLAN_REPOSITORY');

/**
 * Subscription Repository Interface
 */
export interface ISubscriptionRepository {
  save(subscription: Subscription): Promise<void>;
  findById(id: string): Promise<Subscription | null>;
  findByOrganizationId(organizationId: string): Promise<Subscription | null>;
  findByStripeSubscriptionId(stripeSubscriptionId: string): Promise<Subscription | null>;
  findAll(filter?: {
    status?: SubscriptionStatus;
    planId?: string;
    planType?: PlanType;
  }): Promise<Subscription[]>;
  findExpiring(daysUntilExpiry: number): Promise<Subscription[]>;
  findTrialing(): Promise<Subscription[]>;
  findPastDue(): Promise<Subscription[]>;
  delete(id: string): Promise<void>;
}

export const SUBSCRIPTION_REPOSITORY = Symbol('SUBSCRIPTION_REPOSITORY');

/**
 * Usage Repository Interface
 */
export interface IUsageRepository {
  save(usage: Usage): Promise<void>;
  findById(id: string): Promise<Usage | null>;
  findByOrganizationAndPeriod(
    organizationId: string,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<Usage | null>;
  findCurrentByOrganization(organizationId: string): Promise<Usage | null>;
  findBySubscriptionId(subscriptionId: string): Promise<Usage[]>;
  incrementMetric(
    organizationId: string,
    metricType: UsageMetricType,
    amount: number,
  ): Promise<void>;
  setMetric(
    organizationId: string,
    metricType: UsageMetricType,
    value: number,
  ): Promise<void>;
  delete(id: string): Promise<void>;
}

export const USAGE_REPOSITORY = Symbol('USAGE_REPOSITORY');

/**
 * Usage Snapshot Repository Interface
 */
export interface IUsageSnapshotRepository {
  save(snapshot: UsageSnapshot): Promise<void>;
  findById(id: string): Promise<UsageSnapshot | null>;
  findByOrganization(
    organizationId: string,
    options?: { from?: Date; to?: Date; limit?: number },
  ): Promise<UsageSnapshot[]>;
  findBySubscription(
    subscriptionId: string,
    options?: { from?: Date; to?: Date; limit?: number },
  ): Promise<UsageSnapshot[]>;
  delete(id: string): Promise<void>;
}

export const USAGE_SNAPSHOT_REPOSITORY = Symbol('USAGE_SNAPSHOT_REPOSITORY');

/**
 * Invoice Repository Interface
 */
export interface IInvoiceRepository {
  save(invoice: Invoice): Promise<void>;
  findById(id: string): Promise<Invoice | null>;
  findByInvoiceNumber(invoiceNumber: string): Promise<Invoice | null>;
  findByOrganization(
    organizationId: string,
    options?: { status?: InvoiceStatus; limit?: number; offset?: number },
  ): Promise<Invoice[]>;
  findBySubscription(
    subscriptionId: string,
    options?: { status?: InvoiceStatus; limit?: number },
  ): Promise<Invoice[]>;
  findByStripeInvoiceId(stripeInvoiceId: string): Promise<Invoice | null>;
  findOverdue(): Promise<Invoice[]>;
  countByOrganization(organizationId: string, status?: InvoiceStatus): Promise<number>;
  delete(id: string): Promise<void>;
}

export const INVOICE_REPOSITORY = Symbol('INVOICE_REPOSITORY');

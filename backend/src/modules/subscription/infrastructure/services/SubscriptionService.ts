import {
  Injectable,
  Inject,
  Logger,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { v4 as uuidv4 } from "uuid";

import { PlanEntity } from "../persistence/entities/Plan.entity";
import { SubscriptionEntity } from "../persistence/entities/Subscription.entity";
import { UsageEntity } from "../persistence/entities/Usage.entity";
import { InvoiceEntity } from "../persistence/entities/Invoice.entity";

import {
  Plan,
  PlanType,
  BillingCycle,
  PlanFeature,
  PlanPricing,
} from "../../domain/aggregates/Plan";
import {
  Subscription,
  SubscriptionStatus,
} from "../../domain/aggregates/Subscription";
import { Usage, UsageMetricType } from "../../domain/aggregates/Usage";
import {
  Invoice,
  InvoiceStatus,
  generateInvoiceNumber,
} from "../../domain/aggregates/Invoice";

export interface CreateSubscriptionInput {
  organizationId: string;
  planType?: PlanType;
  billingCycle?: BillingCycle;
  withTrial?: boolean;
}

export interface ChangePlanInput {
  subscriptionId: string;
  newPlanType: PlanType;
  billingCycle?: BillingCycle;
  immediate?: boolean;
}

@Injectable()
export class SubscriptionService {
  private readonly logger = new Logger(SubscriptionService.name);

  constructor(
    @InjectRepository(PlanEntity)
    private readonly planRepository: Repository<PlanEntity>,
    @InjectRepository(SubscriptionEntity)
    private readonly subscriptionRepository: Repository<SubscriptionEntity>,
    @InjectRepository(UsageEntity)
    private readonly usageRepository: Repository<UsageEntity>,
    @InjectRepository(InvoiceEntity)
    private readonly invoiceRepository: Repository<InvoiceEntity>,
  ) {}

  // ==================== Plan Methods ====================

  async getAllPlans(activeOnly: boolean = true): Promise<Plan[]> {
    const where = activeOnly ? { isActive: true } : {};
    const entities = await this.planRepository.find({
      where,
      order: { sortOrder: "ASC" },
    });
    return entities.map((e) => this.mapEntityToPlan(e));
  }

  async getPlanById(id: string): Promise<Plan | null> {
    const entity = await this.planRepository.findOne({ where: { id } });
    return entity ? this.mapEntityToPlan(entity) : null;
  }

  async getPlanByType(type: PlanType): Promise<Plan | null> {
    const entity = await this.planRepository.findOne({ where: { type } });
    return entity ? this.mapEntityToPlan(entity) : null;
  }

  async getDefaultPlan(): Promise<Plan | null> {
    const entity = await this.planRepository.findOne({
      where: { isDefault: true },
    });
    return entity ? this.mapEntityToPlan(entity) : null;
  }

  // ==================== Subscription Methods ====================

  async createSubscription(
    input: CreateSubscriptionInput,
  ): Promise<Subscription> {
    const {
      organizationId,
      planType = PlanType.FREE,
      billingCycle = BillingCycle.MONTHLY,
      withTrial = true,
    } = input;

    // Check if subscription already exists
    const existing = await this.subscriptionRepository.findOne({
      where: { organizationId },
    });
    if (existing) {
      throw new BadRequestException("Organization already has a subscription");
    }

    // Get the plan
    const plan = await this.getPlanByType(planType);
    if (!plan) {
      throw new NotFoundException(`Plan type ${planType} not found`);
    }

    const now = new Date();
    const periodEnd = this.calculatePeriodEnd(now, billingCycle);

    let trialStart: Date | undefined;
    let trialEnd: Date | undefined;

    if (withTrial && plan.trialDays > 0) {
      trialStart = now;
      trialEnd = new Date(now.getTime() + plan.trialDays * 24 * 60 * 60 * 1000);
    }

    const subscription = Subscription.create({
      id: uuidv4(),
      organizationId,
      planId: plan.id,
      planType: plan.type,
      billingCycle,
      currentPeriodStart: now,
      currentPeriodEnd: periodEnd,
      trialStart,
      trialEnd,
      cancelAtPeriodEnd: false,
      quantity: 1,
    });

    await this.subscriptionRepository.save(
      this.mapSubscriptionToEntity(subscription),
    );

    // Create initial usage record
    await this.createUsageRecord(
      organizationId,
      subscription.id,
      now,
      periodEnd,
    );

    this.logger.log(
      `Created subscription for organization ${organizationId} with plan ${planType}`,
    );
    return subscription;
  }

  async getSubscription(organizationId: string): Promise<Subscription | null> {
    const entity = await this.subscriptionRepository.findOne({
      where: { organizationId },
    });
    return entity ? this.mapEntityToSubscription(entity) : null;
  }

  async getSubscriptionById(id: string): Promise<Subscription | null> {
    const entity = await this.subscriptionRepository.findOne({ where: { id } });
    return entity ? this.mapEntityToSubscription(entity) : null;
  }

  /**
   * Entitlement check: does an organization's current (active) plan include the
   * given feature code? Used by the shared FeatureGuard to gate paid modules
   * (e.g. "incident_response" for IRM). Falls back to the default (free) plan
   * when the org has no active subscription, so free-tier features still resolve.
   */
  async hasFeature(organizationId: string, featureCode: string): Promise<boolean> {
    const subscription = await this.getSubscription(organizationId);
    let plan: Plan | null;
    if (subscription && subscription.isActive()) {
      plan =
        (await this.getPlanById(subscription.planId)) ??
        (await this.getPlanByType(subscription.planType));
    } else {
      plan = await this.getDefaultPlan();
    }
    return plan?.hasFeature(featureCode) ?? false;
  }

  async changePlan(input: ChangePlanInput): Promise<Subscription> {
    const {
      subscriptionId,
      newPlanType,
      billingCycle,
      immediate = false,
    } = input;

    const subscription = await this.getSubscriptionById(subscriptionId);
    if (!subscription) {
      throw new NotFoundException("Subscription not found");
    }

    const newPlan = await this.getPlanByType(newPlanType);
    if (!newPlan) {
      throw new NotFoundException(`Plan type ${newPlanType} not found`);
    }

    // Determine if upgrade or downgrade
    const planOrder = {
      free: 0,
      starter: 1,
      professional: 2,
      enterprise: 3,
      custom: 4,
    };
    const currentOrder = planOrder[subscription.planType] || 0;
    const newOrder = planOrder[newPlanType] || 0;

    const isUpgrade = newOrder > currentOrder;

    // Update subscription
    subscription.changePlan(newPlan.id, newPlanType);
    if (billingCycle) {
      subscription.changeBillingCycle(billingCycle);
    }

    // If immediate and upgrade, extend period
    if (immediate && isUpgrade) {
      const now = new Date();
      const newPeriodEnd = this.calculatePeriodEnd(
        now,
        subscription.billingCycle,
      );
      subscription.renewPeriod(now, newPeriodEnd);
    }

    await this.subscriptionRepository.update(subscriptionId, {
      planId: subscription.planId,
      planType: subscription.planType,
      billingCycle: subscription.billingCycle,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      updatedAt: subscription.updatedAt,
    });

    this.logger.log(
      `Changed subscription ${subscriptionId} to plan ${newPlanType}`,
    );
    return subscription;
  }

  async cancelSubscription(
    subscriptionId: string,
    immediate: boolean = false,
  ): Promise<Subscription> {
    const subscription = await this.getSubscriptionById(subscriptionId);
    if (!subscription) {
      throw new NotFoundException("Subscription not found");
    }

    if (!subscription.canCancel()) {
      throw new BadRequestException("Subscription cannot be canceled");
    }

    subscription.cancel(immediate);
    await this.subscriptionRepository.save(
      this.mapSubscriptionToEntity(subscription),
    );

    this.logger.log(
      `Canceled subscription ${subscriptionId}, immediate: ${immediate}`,
    );
    return subscription;
  }

  async reactivateSubscription(subscriptionId: string): Promise<Subscription> {
    const subscription = await this.getSubscriptionById(subscriptionId);
    if (!subscription) {
      throw new NotFoundException("Subscription not found");
    }

    subscription.reactivate();
    await this.subscriptionRepository.save(
      this.mapSubscriptionToEntity(subscription),
    );

    this.logger.log(`Reactivated subscription ${subscriptionId}`);
    return subscription;
  }

  async pauseSubscription(
    subscriptionId: string,
    resumeAt?: Date,
  ): Promise<Subscription> {
    const subscription = await this.getSubscriptionById(subscriptionId);
    if (!subscription) {
      throw new NotFoundException("Subscription not found");
    }

    if (!subscription.canPause()) {
      throw new BadRequestException("Subscription cannot be paused");
    }

    subscription.pause(resumeAt);
    await this.subscriptionRepository.save(
      this.mapSubscriptionToEntity(subscription),
    );

    this.logger.log(`Paused subscription ${subscriptionId}`);
    return subscription;
  }

  async resumeSubscription(subscriptionId: string): Promise<Subscription> {
    const subscription = await this.getSubscriptionById(subscriptionId);
    if (!subscription) {
      throw new NotFoundException("Subscription not found");
    }

    if (!subscription.canResume()) {
      throw new BadRequestException("Subscription cannot be resumed");
    }

    subscription.resume();
    await this.subscriptionRepository.save(
      this.mapSubscriptionToEntity(subscription),
    );

    this.logger.log(`Resumed subscription ${subscriptionId}`);
    return subscription;
  }

  // ==================== Usage Methods ====================

  async getCurrentUsage(organizationId: string): Promise<Usage | null> {
    const subscription = await this.getSubscription(organizationId);
    if (!subscription) return null;

    const entity = await this.usageRepository.findOne({
      where: {
        organizationId,
        subscriptionId: subscription.id,
      },
      order: { createdAt: "DESC" },
    });

    return entity ? this.mapEntityToUsage(entity) : null;
  }

  async incrementUsage(
    organizationId: string,
    metricType: UsageMetricType,
    amount: number = 1,
  ): Promise<void> {
    const usage = await this.getCurrentUsage(organizationId);
    if (!usage) {
      this.logger.warn(
        `No usage record found for organization ${organizationId}`,
      );
      return;
    }

    usage.incrementMetric(metricType, amount);
    await this.usageRepository.update(usage.id, {
      metrics: usage.getAllMetrics(),
      lastUpdated: new Date(),
    });
  }

  async setUsage(
    organizationId: string,
    metricType: UsageMetricType,
    value: number,
  ): Promise<void> {
    const usage = await this.getCurrentUsage(organizationId);
    if (!usage) {
      this.logger.warn(
        `No usage record found for organization ${organizationId}`,
      );
      return;
    }

    usage.setMetric(metricType, value);
    await this.usageRepository.update(usage.id, {
      metrics: usage.getAllMetrics(),
      lastUpdated: new Date(),
    });
  }

  async checkUsageLimit(
    organizationId: string,
    metricType: UsageMetricType,
  ): Promise<{
    allowed: boolean;
    current: number;
    limit: number | null;
    percentUsed: number;
  }> {
    const subscription = await this.getSubscription(organizationId);
    if (!subscription) {
      return { allowed: false, current: 0, limit: 0, percentUsed: 0 };
    }

    const plan = await this.getPlanById(subscription.planId);
    if (!plan) {
      return { allowed: false, current: 0, limit: 0, percentUsed: 0 };
    }

    const usage = await this.getCurrentUsage(organizationId);
    const current = usage?.getMetricValue(metricType) || 0;

    // Map metric type to feature code
    const featureCode = this.getFeatureCodeForMetric(metricType);
    const limit = plan.getFeatureLimit(featureCode);

    // null limit means unlimited
    if (limit === null) {
      return { allowed: true, current, limit: null, percentUsed: 0 };
    }

    const percentUsed = Math.round((current / limit) * 100);
    const allowed = current < limit;

    return { allowed, current, limit, percentUsed };
  }

  // ==================== Invoice Methods ====================

  async getInvoices(
    organizationId: string,
    options?: { status?: InvoiceStatus; limit?: number; offset?: number },
  ): Promise<Invoice[]> {
    const where: any = { organizationId };
    if (options?.status) {
      where.status = options.status;
    }

    const entities = await this.invoiceRepository.find({
      where,
      order: { createdAt: "DESC" },
      take: options?.limit || 50,
      skip: options?.offset || 0,
    });

    return entities.map((e) => this.mapEntityToInvoice(e));
  }

  async getInvoiceById(id: string): Promise<Invoice | null> {
    const entity = await this.invoiceRepository.findOne({ where: { id } });
    return entity ? this.mapEntityToInvoice(entity) : null;
  }

  async createInvoice(
    organizationId: string,
    subscriptionId: string,
    amount: number,
    description: string,
  ): Promise<Invoice> {
    const now = new Date();
    const dueDate = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

    const subscription = await this.getSubscriptionById(subscriptionId);
    if (!subscription) {
      throw new NotFoundException("Subscription not found");
    }

    const invoice = Invoice.create({
      id: uuidv4(),
      organizationId,
      subscriptionId,
      invoiceNumber: generateInvoiceNumber(),
      currency: "USD",
      subtotal: amount,
      tax: 0,
      taxRate: 0,
      discount: 0,
      lineItems: [
        {
          id: uuidv4(),
          description,
          quantity: 1,
          unitAmount: amount,
          amount,
          periodStart: subscription.currentPeriodStart,
          periodEnd: subscription.currentPeriodEnd,
        },
      ],
      periodStart: subscription.currentPeriodStart,
      periodEnd: subscription.currentPeriodEnd,
      dueDate,
    });

    await this.invoiceRepository.save(this.mapInvoiceToEntity(invoice));

    this.logger.log(
      `Created invoice ${invoice.invoiceNumber} for organization ${organizationId}`,
    );
    return invoice;
  }

  // ==================== Helper Methods ====================

  private calculatePeriodEnd(start: Date, billingCycle: BillingCycle): Date {
    const end = new Date(start);
    if (billingCycle === BillingCycle.MONTHLY) {
      end.setMonth(end.getMonth() + 1);
    } else {
      end.setFullYear(end.getFullYear() + 1);
    }
    return end;
  }

  private async createUsageRecord(
    organizationId: string,
    subscriptionId: string,
    periodStart: Date,
    periodEnd: Date,
  ): Promise<void> {
    const usage = Usage.create({
      id: uuidv4(),
      organizationId,
      subscriptionId,
      periodStart,
      periodEnd,
    });

    await this.usageRepository.save({
      id: usage.id,
      organizationId: usage.organizationId,
      subscriptionId: usage.subscriptionId,
      periodStart: usage.periodStart,
      periodEnd: usage.periodEnd,
      metrics: usage.getAllMetrics(),
      lastUpdated: usage.lastUpdated,
    });
  }

  private getFeatureCodeForMetric(metricType: UsageMetricType): string {
    const mapping: Record<UsageMetricType, string> = {
      [UsageMetricType.LOG_INGESTION_GB]: "log_ingestion_gb",
      [UsageMetricType.METRIC_DATA_POINTS]: "metric_data_points",
      [UsageMetricType.TRACE_SPANS]: "trace_spans",
      [UsageMetricType.API_CALLS]: "api_calls",
      [UsageMetricType.USERS]: "users",
      [UsageMetricType.DASHBOARDS]: "dashboards",
      [UsageMetricType.ALERT_RULES]: "alert_rules",
      [UsageMetricType.API_KEYS]: "api_keys",
    };
    return mapping[metricType] || metricType;
  }

  // ==================== Mappers ====================

  private mapEntityToPlan(entity: PlanEntity): Plan {
    return Plan.reconstitute({
      id: entity.id,
      name: entity.name,
      type: entity.type,
      description: entity.description,
      features: entity.features,
      pricing: entity.pricing,
      isActive: entity.isActive,
      isDefault: entity.isDefault,
      sortOrder: entity.sortOrder,
      trialDays: entity.trialDays,
      metadata: entity.metadata,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private mapEntityToSubscription(entity: SubscriptionEntity): Subscription {
    return Subscription.reconstitute({
      id: entity.id,
      organizationId: entity.organizationId,
      planId: entity.planId,
      planType: entity.planType,
      status: entity.status,
      billingCycle: entity.billingCycle,
      currentPeriodStart: entity.currentPeriodStart,
      currentPeriodEnd: entity.currentPeriodEnd,
      trialStart: entity.trialStart,
      trialEnd: entity.trialEnd,
      canceledAt: entity.canceledAt,
      cancelAtPeriodEnd: entity.cancelAtPeriodEnd,
      pausedAt: entity.pausedAt,
      resumeAt: entity.resumeAt,
      quantity: entity.quantity,
      stripeSubscriptionId: entity.stripeSubscriptionId,
      stripeCustomerId: entity.stripeCustomerId,
      metadata: entity.metadata,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private mapSubscriptionToEntity(
    subscription: Subscription,
  ): Partial<SubscriptionEntity> {
    return {
      id: subscription.id,
      organizationId: subscription.organizationId,
      planId: subscription.planId,
      planType: subscription.planType,
      status: subscription.status,
      billingCycle: subscription.billingCycle,
      currentPeriodStart: subscription.currentPeriodStart,
      currentPeriodEnd: subscription.currentPeriodEnd,
      trialStart: subscription.trialStart,
      trialEnd: subscription.trialEnd,
      canceledAt: subscription.canceledAt,
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      pausedAt: subscription.pausedAt,
      resumeAt: subscription.resumeAt,
      quantity: subscription.quantity,
      stripeSubscriptionId: subscription.stripeSubscriptionId,
      stripeCustomerId: subscription.stripeCustomerId,
      metadata: subscription.metadata,
    };
  }

  private mapEntityToUsage(entity: UsageEntity): Usage {
    const metrics = new Map<UsageMetricType, number>();
    Object.entries(entity.metrics).forEach(([key, value]) => {
      metrics.set(key as UsageMetricType, value);
    });

    return Usage.reconstitute({
      id: entity.id,
      organizationId: entity.organizationId,
      subscriptionId: entity.subscriptionId,
      periodStart: entity.periodStart,
      periodEnd: entity.periodEnd,
      metrics,
      lastUpdated: entity.lastUpdated,
      createdAt: entity.createdAt,
    });
  }

  private mapEntityToInvoice(entity: InvoiceEntity): Invoice {
    return Invoice.reconstitute({
      id: entity.id,
      organizationId: entity.organizationId,
      subscriptionId: entity.subscriptionId,
      invoiceNumber: entity.invoiceNumber,
      status: entity.status,
      currency: entity.currency,
      subtotal: entity.subtotal,
      tax: entity.tax,
      taxRate: Number(entity.taxRate),
      discount: entity.discount,
      total: entity.total,
      amountPaid: entity.amountPaid,
      amountDue: entity.amountDue,
      lineItems: entity.lineItems,
      periodStart: entity.periodStart,
      periodEnd: entity.periodEnd,
      dueDate: entity.dueDate,
      paidAt: entity.paidAt,
      voidedAt: entity.voidedAt,
      stripeInvoiceId: entity.stripeInvoiceId,
      stripePaymentIntentId: entity.stripePaymentIntentId,
      hostedInvoiceUrl: entity.hostedInvoiceUrl,
      pdfUrl: entity.pdfUrl,
      notes: entity.notes,
      metadata: entity.metadata,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private mapInvoiceToEntity(invoice: Invoice): Partial<InvoiceEntity> {
    return {
      id: invoice.id,
      organizationId: invoice.organizationId,
      subscriptionId: invoice.subscriptionId,
      invoiceNumber: invoice.invoiceNumber,
      status: invoice.status,
      currency: invoice.currency,
      subtotal: invoice.subtotal,
      tax: invoice.tax,
      taxRate: invoice.taxRate,
      discount: invoice.discount,
      total: invoice.total,
      amountPaid: invoice.amountPaid,
      amountDue: invoice.amountDue,
      lineItems: invoice.lineItems,
      periodStart: invoice.periodStart,
      periodEnd: invoice.periodEnd,
      dueDate: invoice.dueDate,
      paidAt: invoice.paidAt,
      voidedAt: invoice.voidedAt,
      stripeInvoiceId: invoice.stripeInvoiceId,
      stripePaymentIntentId: invoice.stripePaymentIntentId,
      hostedInvoiceUrl: invoice.hostedInvoiceUrl,
      pdfUrl: invoice.pdfUrl,
      notes: invoice.notes,
      metadata: invoice.metadata,
    };
  }
}

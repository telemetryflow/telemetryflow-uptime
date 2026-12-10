import { BillingCycle, PlanType } from '../../domain/aggregates/Plan';
import { SubscriptionStatus } from '../../domain/aggregates/Subscription';

export interface CreateSubscriptionDto {
  organizationId: string;
  planType: PlanType;
  billingCycle: BillingCycle;
  withTrial?: boolean;
}

export interface ChangePlanDto {
  subscriptionId: string;
  newPlanType: PlanType;
  billingCycle: BillingCycle;
  immediate?: boolean;
}

export interface SubscriptionSummaryDto {
  id: string;
  organizationId: string;
  planType: PlanType;
  status: SubscriptionStatus;
  billingCycle: BillingCycle;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  isActive: boolean;
  isTrialing: boolean;
  daysRemainingInPeriod: number;
}

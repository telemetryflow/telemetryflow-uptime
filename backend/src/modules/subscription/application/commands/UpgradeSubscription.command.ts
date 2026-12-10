import { BillingCycle, PlanType } from '../../domain/aggregates/Plan';

export class UpgradeSubscriptionCommand {
  constructor(
    public readonly subscriptionId: string,
    public readonly organizationId: string,
    public readonly newPlanType: PlanType,
    public readonly billingCycle: BillingCycle,
    public readonly immediate: boolean = false,
  ) {}
}

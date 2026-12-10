import { BillingCycle, PlanType } from '../../domain/aggregates/Plan';

export class CreateSubscriptionCommand {
  constructor(
    public readonly organizationId: string,
    public readonly planType: PlanType,
    public readonly billingCycle: BillingCycle,
    public readonly withTrial: boolean = false,
  ) {}
}

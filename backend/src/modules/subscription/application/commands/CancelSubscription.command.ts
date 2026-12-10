export class CancelSubscriptionCommand {
  constructor(
    public readonly subscriptionId: string,
    public readonly organizationId: string,
    public readonly immediate: boolean = false,
  ) {}
}

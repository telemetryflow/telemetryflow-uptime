export class RemediationPlanCreatedEvent {
  constructor(
    readonly planId: string,
    readonly organizationId: string,
    readonly triggerType: string,
    readonly title: string,
  ) {}
}

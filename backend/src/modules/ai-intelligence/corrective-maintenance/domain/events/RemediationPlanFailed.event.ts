export class RemediationPlanFailedEvent {
  constructor(
    readonly planId: string,
    readonly organizationId: string,
    readonly reason: string,
  ) {}
}

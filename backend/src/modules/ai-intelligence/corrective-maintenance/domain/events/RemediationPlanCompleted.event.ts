export class RemediationPlanCompletedEvent {
  constructor(
    readonly planId: string,
    readonly organizationId: string,
    readonly actionCount: number,
  ) {}
}

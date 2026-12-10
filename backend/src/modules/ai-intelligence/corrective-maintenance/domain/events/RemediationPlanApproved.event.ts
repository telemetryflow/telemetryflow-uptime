export class RemediationPlanApprovedEvent {
  constructor(
    readonly planId: string,
    readonly organizationId: string,
    readonly approvedBy: string,
  ) {}
}

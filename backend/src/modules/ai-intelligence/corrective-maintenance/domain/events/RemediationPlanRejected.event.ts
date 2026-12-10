export class RemediationPlanRejectedEvent {
  constructor(
    readonly planId: string,
    readonly organizationId: string,
    readonly rejectedBy: string,
    readonly comment?: string,
  ) {}
}

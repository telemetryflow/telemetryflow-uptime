export class ApproveRemediationPlanCommand {
  constructor(
    public readonly planId: string,
    public readonly organizationId: string,
    public readonly userId: string,
  ) {}
}

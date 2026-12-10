export class RejectRemediationPlanCommand {
  constructor(
    public readonly planId: string,
    public readonly organizationId: string,
    public readonly userId: string,
    public readonly comment?: string,
  ) {}
}

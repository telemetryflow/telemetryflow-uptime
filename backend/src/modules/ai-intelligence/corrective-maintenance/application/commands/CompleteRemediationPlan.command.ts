export class CompleteRemediationPlanCommand {
  constructor(
    public readonly planId: string,
    public readonly organizationId: string,
  ) {}
}

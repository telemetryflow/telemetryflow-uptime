export class ExecuteRemediationPlanCommand {
  constructor(
    public readonly planId: string,
    public readonly organizationId: string,
  ) {}
}

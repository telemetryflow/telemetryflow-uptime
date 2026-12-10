export class FailRemediationPlanCommand {
  constructor(
    public readonly planId: string,
    public readonly organizationId: string,
    public readonly reason: string,
  ) {}
}

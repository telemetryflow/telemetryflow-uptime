export class GetRemediationPlanQuery {
  constructor(
    public readonly planId: string,
    public readonly organizationId: string,
  ) {}
}

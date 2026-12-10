export class ListRemediationPlansQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page?: number,
    public readonly pageSize?: number,
    public readonly status?: string,
    public readonly triggerType?: string,
    public readonly riskLevel?: string,
    public readonly from?: string,
    public readonly to?: string,
  ) {}
}

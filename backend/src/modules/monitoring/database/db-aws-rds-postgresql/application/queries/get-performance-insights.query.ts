export class GetPerformanceInsightsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly dimensionGroup?: string,
  ) {}
}

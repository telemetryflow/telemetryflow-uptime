export class GetTsdbInstanceMetricsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly metricNames: string[],
    public readonly from: Date,
    public readonly to: Date,
    public readonly step: number,
  ) {}
}

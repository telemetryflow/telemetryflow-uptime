export class GetMetricsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly metricNames: string[],
    public readonly from: Date,
    public readonly to: Date,
    public readonly step: '1m' | '1h' | '1d' = '1m',
    public readonly source?: string,
  ) {}
}

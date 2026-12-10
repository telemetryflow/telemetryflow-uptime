export class GetDAXClusterMetricsQuery {
  constructor(
    public readonly clusterName: string,
    public readonly organizationId: string,
    public readonly startTime: Date,
    public readonly endTime: Date,
    public readonly metricNames?: string[],
  ) {}
}

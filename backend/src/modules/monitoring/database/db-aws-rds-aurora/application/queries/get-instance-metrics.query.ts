export class GetInstanceMetricsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly instanceId: string,
    public readonly metricNames: string[],
    public readonly from: Date,
    public readonly to: Date,
    public readonly interval: "1m" | "1h" | "1d" = "1m",
  ) {}
}

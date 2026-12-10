export class GetInstanceMetricsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly metricNames: string[],
    public readonly from: string,
    public readonly to: string,
    public readonly step: string,
    public readonly timezone: string | undefined,
    public readonly organizationId: string,
  ) {}
}

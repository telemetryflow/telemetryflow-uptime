export class SyncTsdbMetricsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly metrics: Array<{
      metricName: string;
      metricValue: number;
      metricType: string;
      timestamp: string;
    }>,
  ) {}
}

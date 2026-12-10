export class SyncSqliteMetricsCommand {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly metrics: Array<{
      metricName: string;
      metricValue: number;
      labels?: Record<string, string>;
    }>,
  ) {}
}

export class IngestAuroraMetricsCommand {
  constructor(
    public readonly organizationId: string,
    public readonly workspaceId: string,
    public readonly metrics: Array<{
      clusterIdentifier: string;
      instanceIdentifier: string;
      metricName: string;
      metricCategory: string;
      value: number;
      unit: string;
      dimensions: Record<string, string>;
    }>,
  ) {}
}

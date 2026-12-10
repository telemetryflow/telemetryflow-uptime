/**
 * GetInstanceMetrics Query
 *
 * Retrieves time-series metric data for a specific Confluent Kafka instance.
 */

export class GetInstanceMetricsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly metricNames: string[],
    public readonly from: Date,
    public readonly to: Date,
    public readonly step?: number,
    public readonly timezone?: string,
  ) {}
}

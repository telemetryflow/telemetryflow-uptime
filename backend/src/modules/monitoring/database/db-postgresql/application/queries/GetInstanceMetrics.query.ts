/**
 * GetInstanceMetrics Query
 *
 * Retrieves time-series metric data for a specific PostgreSQL instance.
 * Delegates to PostgresMetricsRepository.getTimeSeries() with MV routing
 * for optimal resolution based on the requested time range.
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

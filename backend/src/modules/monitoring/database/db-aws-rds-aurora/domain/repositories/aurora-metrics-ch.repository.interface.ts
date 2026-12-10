export interface AuroraMetricsQueryParams {
  instanceId: string;
  organizationId: string;
  metricNames?: string[];
  from: Date;
  to: Date;
}

export interface AuroraMetricPoint {
  timestamp: string;
  metricName: string;
  value: number;
  labels: Record<string, string>;
}

export const AURORA_METRICS_CH_REPOSITORY = Symbol(
  "AURORA_METRICS_CH_REPOSITORY",
);

/**
 * Repository interface for Aurora performance metrics stored in ClickHouse.
 */
export interface IAuroraMetricsCHRepository {
  /**
   * Insert a batch of metric data points into ClickHouse.
   */
  insertBatch(metrics: AuroraMetricPoint[]): Promise<void>;

  /**
   * Query metrics for a specific Aurora instance over a time range.
   */
  queryMetrics(params: AuroraMetricsQueryParams): Promise<AuroraMetricPoint[]>;

  /**
   * Get the latest metric snapshot for a given instance.
   */
  getLatestMetrics(
    instanceId: string,
    organizationId: string,
    metricNames?: string[],
  ): Promise<AuroraMetricPoint[]>;

  /**
   * Get aggregated metric statistics (avg, min, max, p95) over a time range.
   */
  getMetricStats(params: {
    instanceId: string;
    organizationId: string;
    metricName: string;
    from: Date;
    to: Date;
    intervalMinutes?: number;
  }): Promise<
    Array<{
      timestamp: string;
      avg: number;
      min: number;
      max: number;
      p95: number;
    }>
  >;
}

export const CACHE_REDIS_METRICS_REPOSITORY = Symbol('CACHE_REDIS_METRICS_REPOSITORY');

/**
 * Repository interface for Redis cache metrics stored in ClickHouse.
 */
export interface ICacheRedisMetricsRepository {
  /**
   * Query time-series metrics for a specific Redis instance.
   * Returns aggregated data points within the given time range.
   */
  getTimeSeries(params: {
    instanceId: string;
    organizationId: string;
    metricNames?: string[];
    startTime: Date;
    endTime: Date;
    stepSeconds?: number;
  }): Promise<
    Array<{
      timestamp: string;
      metricName: string;
      value: number;
      labels: Record<string, string>;
    }>
  >;

  /**
   * Get the latest metric values for an instance.
   */
  getLatestValues(params: {
    instanceId: string;
    organizationId: string;
    metricNames?: string[];
    limit?: number;
  }): Promise<
    Array<{
      timestamp: string;
      metricName: string;
      value: number;
      labels: Record<string, string>;
    }>
  >;
}

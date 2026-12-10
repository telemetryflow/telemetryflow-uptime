export const CACHE_MEMCACHE_METRICS_REPOSITORY = Symbol('CACHE_MEMCACHE_METRICS_REPOSITORY');

/**
 * Repository interface for Memcache cache metrics stored in ClickHouse.
 */
export interface ICacheMemcacheMetricsRepository {
  /**
   * Query time-series metrics for a specific Memcache instance.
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

import { PostgreSQLMetric } from '../../shared/types';

export const POSTGRES_METRICS_REPOSITORY = Symbol('POSTGRES_METRICS_REPOSITORY');

/**
 * Repository interface for PostgreSQL metrics stored in ClickHouse.
 */
export interface IPostgresMetricsRepository {
  /**
   * Insert a batch of metric records into ClickHouse.
   */
  insertBatch(metrics: PostgreSQLMetric[]): Promise<void>;

  /**
   * Query time-series metrics for a specific instance.
   * Returns aggregated data points within the given time range.
   */
  getTimeSeries(params: {
    instanceId: string;
    organizationId: string;
    metricNames?: string[];
    startTime: Date;
    endTime: Date;
    stepSeconds?: number;
    dbname?: string;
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

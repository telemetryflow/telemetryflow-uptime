export const QUEUE_RABBITMQ_METRICS_REPOSITORY = Symbol('QUEUE_RABBITMQ_METRICS_REPOSITORY');

/**
 * Repository interface for RabbitMQ queueing metrics stored in ClickHouse.
 */
export interface IQueueRabbitmqMetricsRepository {
  /**
   * Query time-series metrics for a specific RabbitMQ instance.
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

  /**
   * Latest metric values across ALL instances of an organization
   * (org-wide fleet summary + per-entity label derivation).
   */
  getLatestValuesByOrg(params: {
    organizationId: string;
    metricNames?: string[];
    sinceMs?: number;
    limit?: number;
  }): Promise<
    Array<{
      instanceId: string;
      timestamp: string;
      metricName: string;
      value: number;
      labels: Record<string, string>;
    }>
  >;
}

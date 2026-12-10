export const NATS_JETSTREAM_METRICS_REPOSITORY = Symbol('NATS_JETSTREAM_METRICS_REPOSITORY');

/**
 * Repository interface for NATS JetStream metrics stored in ClickHouse.
 */
export interface INatsJetstreamMetricsRepository {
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

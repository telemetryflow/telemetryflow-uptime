export interface RDSPostgreSQLPIMetricInsert {
  timestamp: string;
  organization_id: string;
  workspace_id: string;
  instance_id: string;
  db_instance_identifier: string;
  metric_name: string;
  dimension_group: string;
  dimension_value: string;
  value: number;
  dimensions: Record<string, string>;
}

export interface RDSPostgreSQLPIMetricPoint {
  timestamp: string;
  metricName: string;
  dimensionGroup: string;
  dimensionValue: string;
  value: number;
  dimensions: Record<string, string>;
}

export const RDS_POSTGRESQL_PI_METRICS_REPOSITORY = Symbol(
  "RDS_POSTGRESQL_PI_METRICS_REPOSITORY",
);

/**
 * Repository interface for RDS PostgreSQL Performance Insights metrics
 * stored in ClickHouse.
 */
export interface IRDSPostgreSQLPIMetricsRepository {
  /**
   * Insert a batch of PI metric data points into ClickHouse.
   */
  insertBatch(metrics: RDSPostgreSQLPIMetricInsert[]): Promise<void>;

  /**
   * Query PI metrics for a specific instance over a time range.
   */
  queryMetrics(params: {
    organizationId: string;
    instanceId: string;
    metricName?: string;
    dimensionGroup?: string;
    from: Date;
    to: Date;
    interval?: "raw" | "1m" | "1h" | "1d";
  }): Promise<RDSPostgreSQLPIMetricPoint[]>;

  /**
   * Get top SQL queries by load from PI data.
   */
  getTopSQL(params: {
    organizationId: string;
    instanceId: string;
    from: Date;
    to: Date;
    limit?: number;
  }): Promise<
    Array<{
      queryDigest: string;
      totalLoad: number;
      avgLoad: number;
      executions: number;
    }>
  >;

  /**
   * Get wait event distribution from PI data.
   */
  getWaitEvents(params: {
    organizationId: string;
    instanceId: string;
    from: Date;
    to: Date;
  }): Promise<
    Array<{
      waitEventType: string;
      waitEvent: string;
      totalLoad: number;
      percentage: number;
    }>
  >;

  /**
   * Get the latest PI metric snapshot for a given instance.
   */
  getLatestMetrics(
    instanceId: string,
    organizationId: string,
    metricNames?: string[],
  ): Promise<RDSPostgreSQLPIMetricPoint[]>;
}

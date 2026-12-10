export interface RDSPostgreSQLMetricInsert {
  timestamp: string;
  organization_id: string;
  workspace_id: string;
  instance_id: string;
  db_instance_identifier: string;
  metric_name: string;
  metric_category: string;
  value: number;
  unit: string;
  source: "cloudwatch" | "enhanced_monitoring" | "direct_query" | "agent";
  dimensions: Record<string, string>;
}

export interface RDSPostgreSQLMetricPoint {
  timestamp: string;
  metricName: string;
  value: number;
  unit: string;
  source: string;
  dimensions: Record<string, string>;
}

export const RDS_POSTGRESQL_METRICS_REPOSITORY = Symbol(
  "RDS_POSTGRESQL_METRICS_REPOSITORY",
);

/**
 * Repository interface for RDS PostgreSQL metrics stored in ClickHouse.
 */
export interface IRDSPostgreSQLMetricsRepository {
  /**
   * Insert a batch of metric data points into ClickHouse.
   */
  insertBatch(metrics: RDSPostgreSQLMetricInsert[]): Promise<void>;

  /**
   * Query metrics for a specific instance over a time range.
   * Automatically selects the appropriate rollup MV based on the time range.
   */
  queryMetrics(params: {
    organizationId: string;
    instanceId?: string;
    dbInstanceIdentifier?: string;
    metricNames?: string[];
    metricCategory?: string;
    source?: string;
    from: Date;
    to: Date;
    interval?: "raw" | "1m" | "1h" | "1d";
  }): Promise<RDSPostgreSQLMetricPoint[]>;

  /**
   * Get the latest metric snapshot for a given instance.
   */
  getLatestMetrics(
    instanceId: string,
    organizationId: string,
    metricNames?: string[],
  ): Promise<RDSPostgreSQLMetricPoint[]>;

  /**
   * Get aggregated metric statistics over a time range.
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

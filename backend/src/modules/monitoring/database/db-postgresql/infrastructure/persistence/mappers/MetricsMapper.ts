import { PostgreSQLMetric } from '../../../shared/types';

/**
 * ClickHouse row shape for db_postgresql_metrics.
 * Column names match the ClickHouse schema (snake_case).
 */
export interface MetricRow {
  timestamp: string;
  instance_id: string;
  instance_host: string;
  dbname: string;
  metric_name: string;
  value: number;
  labels: Record<string, string>;
  organization_id: string;
  workspace_id: string;
  tenant_id: string;
}

/**
 * MetricsMapper
 *
 * Transforms between domain/shared types and ClickHouse row format.
 * ClickHouse uses snake_case column names; domain types use camelCase.
 */
export class MetricsMapper {
  /**
   * Convert a domain PostgreSQLMetric to a ClickHouse-compatible row.
   */
  static toRow(metric: PostgreSQLMetric): MetricRow {
    return {
      timestamp: metric.timestamp instanceof Date
        ? metric.timestamp.toISOString().replace('T', ' ').replace('Z', '')
        : String(metric.timestamp),
      instance_id: metric.instanceId,
      instance_host: metric.instanceHost,
      dbname: metric.dbname,
      metric_name: metric.metricName,
      value: metric.value,
      labels: metric.labels,
      organization_id: metric.organizationId,
      workspace_id: metric.workspaceId,
      tenant_id: metric.tenantId,
    };
  }

  /**
   * Convert a batch of metrics to ClickHouse rows.
   */
  static toRows(metrics: PostgreSQLMetric[]): MetricRow[] {
    return metrics.map((m) => MetricsMapper.toRow(m));
  }

  /**
   * Convert a ClickHouse query result row to a simplified time-series point.
   */
  static rowToTimeSeriesPoint(row: Record<string, unknown>): {
    timestamp: string;
    metricName: string;
    value: number;
    labels: Record<string, string>;
  } {
    return {
      timestamp: String(row.ts ?? row.timestamp ?? ''),
      metricName: String(row.metricName ?? row.metric_name ?? ''),
      value: Number(row.value ?? 0),
      labels: (row.labels ?? {}) as Record<string, string>,
    };
  }
}

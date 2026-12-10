export interface MetricDataPoint {
  timestamp: Date;
  metricName: string;
  value: number;
  labels: Record<string, string>;
  serviceName: string;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
}

export interface MetricQueryFilter {
  metricName?: string;
  serviceName?: string;
  labels?: Record<string, string>;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  from: Date;
  to: Date;
}

export interface MetricQueryResult {
  metrics: MetricDataPoint[];
  total: number;
}

export interface IMetricsRepository {
  ingest(dataPoints: MetricDataPoint[]): Promise<void>;
  query(filter: MetricQueryFilter, limit?: number): Promise<MetricQueryResult>;
  getMetricNames(organizationId: string): Promise<string[]>;
  getLabels(
    metricName: string,
    organizationId: string,
  ): Promise<Record<string, string[]>>;
  getServiceNames(organizationId: string): Promise<string[]>;
}

export const METRICS_REPOSITORY = "IMetricsRepository";

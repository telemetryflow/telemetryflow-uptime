export interface MetricDataPoint {
  timestamp: string;
  metricName: string;
  avgValue: number;
  minValue: number;
  maxValue: number;
  count: number;
}

export interface MetricsQueryParams {
  instanceId: string;
  organizationId: string;
  metricNames?: string[];
  from: Date;
  to: Date;
  table: string;
}

export interface IClickHouseMetricsRepository {
  queryMetrics(params: MetricsQueryParams): Promise<MetricDataPoint[]>;
  queryTables(
    instanceId: string,
    organizationId: string,
    database?: string,
  ): Promise<Record<string, unknown>[]>;
  queryReplication(instanceId: string, organizationId: string): Promise<Record<string, unknown>[]>;
  queryCluster(instanceId: string, organizationId: string): Promise<Record<string, unknown>[]>;
  queryStorage(instanceId: string, organizationId: string): Promise<Record<string, unknown>>;
  queryDictionaries(instanceId: string, organizationId: string): Promise<Record<string, unknown>[]>;
}

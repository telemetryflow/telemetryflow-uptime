export interface MetricDataPoint {
  timestamp: string;
  value: number;
}

export interface MetricTimeSeries {
  metricName: string;
  instanceId: string;
  data: MetricDataPoint[];
}

export interface MetricSummary {
  metricName: string;
  value: number;
  unit: string;
  timestamp: string;
}

export interface DigestRow {
  digest: string;
  digest_text: string;
  schema_name: string;
  calls: number;
  total_time_us: number;
  avg_time_us: number;
  max_time_us: number;
  rows_sent: number;
  rows_examined: number;
  rows_affected: number;
  tmp_disk_tables: number;
  no_index_used: number;
  first_seen: string;
  last_seen: string;
}

export interface SchemaDatabase {
  database_name: string;
  table_count: number;
  total_size_bytes: number;
}

export interface SchemaTable {
  table_name: string;
  engine: string;
  row_count: number;
  data_size_bytes: number;
  index_size_bytes: number;
  auto_increment_usage_pct: number;
  fragmentation_ratio: number;
}

export interface SlowQueryRow {
  digest: string;
  digest_text: string;
  schema_name: string;
  avg_time_us: number;
  max_time_us: number;
  calls: number;
  last_seen: string;
}

export interface IMySQLMetricsRepository {
  queryTimeSeries(organizationId: string, instanceId: string, metricNames: string[], from: string, to: string, step: string, timezone?: string): Promise<MetricTimeSeries[]>;
  getLatestMetrics(organizationId: string, instanceId: string, metricNames: string[]): Promise<MetricSummary[]>;
  getAggregateStats(organizationId: string): Promise<Record<string, number>>;
  queryDigests(organizationId: string, instanceId: string, from: string, to: string, sort: string, order: string, schema?: string, page?: number, pageSize?: number): Promise<{ rows: DigestRow[]; total: number }>;
  getDigestDetail(organizationId: string, instanceId: string, digest: string, from: string, to: string): Promise<DigestRow | null>;
  getDigestTrend(organizationId: string, instanceId: string, digest: string, from: string, to: string): Promise<MetricDataPoint[]>;
  getSlowQueries(organizationId: string, instanceId: string, from: string, to: string, threshold?: number): Promise<SlowQueryRow[]>;
  getSchemaStats(instanceId: string): Promise<{ databases: SchemaDatabase[]; tables: SchemaTable[] }>;
  getTableDetails(instanceId: string, database: string, table: string): Promise<SchemaTable | null>;
}

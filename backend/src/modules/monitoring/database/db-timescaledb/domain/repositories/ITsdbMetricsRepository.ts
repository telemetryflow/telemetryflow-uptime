export interface TsdbMetricsQueryParams {
  instanceId: string;
  organizationId: string;
  metricNames?: string[];
  from: Date;
  to: Date;
  table: string;
}

export interface ITsdbMetricsRepository {
  queryMetrics(params: TsdbMetricsQueryParams): Promise<any[]>;
  queryHypertables(instanceId: string, organizationId: string): Promise<any[]>;
  queryChunks(instanceId: string, organizationId: string, hypertableName?: string): Promise<any[]>;
  queryContinuousAggregates(instanceId: string, organizationId: string): Promise<any[]>;
  queryCompressionStats(instanceId: string, organizationId: string): Promise<any[]>;
  queryRetentionPolicies(instanceId: string, organizationId: string): Promise<any[]>;
  queryJobs(instanceId: string, organizationId: string): Promise<any[]>;
  queryJobHistory(instanceId: string, organizationId: string, jobName?: string, limit?: number): Promise<any[]>;
  queryDataNodes(instanceId: string, organizationId: string): Promise<any[]>;
}

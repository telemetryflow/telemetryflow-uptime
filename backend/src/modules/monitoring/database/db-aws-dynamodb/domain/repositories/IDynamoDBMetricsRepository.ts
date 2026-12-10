export const DYNAMODB_METRICS_REPOSITORY = Symbol('DYNAMODB_METRICS_REPOSITORY');

export interface DynamoDBMetricPoint {
  timestamp: string;
  metricName: string;
  value: number;
  labels: Record<string, string>;
}

export interface DynamoDBMetricInsert {
  timestamp: string;
  tenantId: string;
  organizationId: string;
  workspaceId: string;
  instanceId: string;
  region: string;
  tableName: string;
  indexName?: string;
  metricName: string;
  metricValue: number;
  metricStat?: string;
  dimensions?: Record<string, string>;
  collectedAt: string;
}

export interface IDynamoDBMetricsRepository {
  insertBatch(metrics: DynamoDBMetricInsert[]): Promise<void>;
  getTimeSeries(params: {
    organizationId: string;
    instanceId?: string;
    tableName?: string;
    metricNames?: string[];
    startTime: Date;
    endTime: Date;
    stepSeconds?: number;
    rollup?: 'raw' | '1m' | '1h' | '1d';
  }): Promise<DynamoDBMetricPoint[]>;
  getLatestValues(params: {
    organizationId: string;
    instanceId?: string;
    metricNames?: string[];
    limit?: number;
  }): Promise<DynamoDBMetricPoint[]>;
  getTopTables(params: {
    organizationId: string;
    metricName: string;
    startTime: Date;
    endTime: Date;
    limit?: number;
  }): Promise<Array<{ tableName: string; value: number }>>;
}

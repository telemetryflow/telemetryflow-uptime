import config from '@/config';
import { iamClient } from './iam';
import type {
  AwsDynamodbInstance,
  AwsDynamodbOverviewStats,
  AwsDynamodbInstanceListResult,
  DynamoDBTableListResult,
  DynamoDBTable,
  DynamoDBMetricPoint,
  DynamoDBAlertRule,
  DynamoDBCapacityData,
  DynamoDBIndexMetrics,
} from '@/types/db-monitoring-aws-dynamodb';

export const DB_AWS_DYNAMODB_ENDPOINTS = {
  LIST_INSTANCES: '/db-monitoring/aws-dynamodb/instances',
  GET_INSTANCE: (id: string) => `/db-monitoring/aws-dynamodb/instances/${id}`,
  GET_OVERVIEW_STATS: '/db-monitoring/aws-dynamodb/overview',
  HEALTH: '/db-monitoring/aws-dynamodb/health',
  LIST_TABLES: '/db-monitoring/aws-dynamodb/tables',
  GET_TABLE: (id: string) => `/db-monitoring/aws-dynamodb/tables/${id}`,
  GET_TABLE_METRICS: (id: string) => `/db-monitoring/aws-dynamodb/tables/${id}/metrics`,
  GET_TABLE_INDEXES: (id: string) => `/db-monitoring/aws-dynamodb/tables/${id}/indexes`,
  GET_TABLE_CAPACITY: (id: string) => `/db-monitoring/aws-dynamodb/tables/${id}/capacity`,
  GET_TABLE_ALERTS: (id: string) => `/db-monitoring/aws-dynamodb/tables/${id}/alerts`,
  CREATE_ALERT: (id: string) => `/db-monitoring/aws-dynamodb/tables/${id}/alerts`,
};

// Mock data
const mockInstances: AwsDynamodbInstance[] = [
  {
    id: 'mock-aws-dynamodb-001',
    name: 'AWS DynamoDB-prod-01',
    host: 'aws-dynamodb-prod.internal',
    port: 8000,
    status: 'healthy',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const mockOverviewStats: AwsDynamodbOverviewStats = {
  totalInstances: 1,
  healthyInstances: 1,
  warningInstances: 0,
  criticalInstances: 0,
};

const mockTables: DynamoDBTable[] = [
  {
    id: 'mock-table-001',
    name: 'Users',
    instanceId: 'mock-aws-dynamodb-001',
    region: 'us-east-1',
    tableStatus: 'ACTIVE',
    billingMode: 'PAY_PER_REQUEST',
    tableClass: 'STANDARD',
    itemCount: 1500000,
    sizeBytes: 536870912,
    keySchema: [{ AttributeName: 'userId', KeyType: 'HASH' }],
    attributeDefinitions: [{ AttributeName: 'userId', AttributeType: 'S' }],
    gsiConfig: [{ IndexName: 'EmailIndex', KeySchema: [{ AttributeName: 'email', KeyType: 'HASH' }], Projection: { ProjectionType: 'ALL' }, IndexStatus: 'ACTIVE', ItemCount: 1500000, IndexSizeBytes: 268435456 }],
    lsiConfig: [],
    replicaRegions: [{ RegionName: 'eu-west-1' }, { RegionName: 'ap-southeast-3' }],
    autoScalingConfig: {},
    streamEnabled: true,
    streamArn: 'arn:aws:dynamodb:us-east-1:123456789:table/Users/stream/2024-01-01',
    streamViewType: 'NEW_AND_OLD_IMAGES',
    sseEnabled: true,
    pointInTimeRecovery: true,
    ttlEnabled: true,
    ttlAttribute: 'expiresAt',
    tags: { Environment: 'production', Team: 'backend' },
    provider: 'aws-dynamodb',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    throttleCount24h: 12,
  },
  {
    id: 'mock-table-002',
    name: 'Orders',
    instanceId: 'mock-aws-dynamodb-001',
    region: 'us-east-1',
    tableStatus: 'ACTIVE',
    billingMode: 'PROVISIONED',
    tableClass: 'STANDARD',
    itemCount: 8500000,
    sizeBytes: 3221225472,
    keySchema: [{ AttributeName: 'orderId', KeyType: 'HASH' }],
    attributeDefinitions: [{ AttributeName: 'orderId', AttributeType: 'S' }],
    gsiConfig: [],
    lsiConfig: [],
    replicaRegions: [],
    autoScalingConfig: { read: { min: 100, max: 1000, target: 70 }, write: { min: 50, max: 500, target: 70 } },
    streamEnabled: false,
    sseEnabled: true,
    pointInTimeRecovery: true,
    ttlEnabled: false,
    tags: { Environment: 'production' },
    provider: 'aws-dynamodb',
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    throttleCount24h: 0,
  },
];

const generateMockMetrics = (metricNames: string[], hours = 1): DynamoDBMetricPoint[] => {
  const points: DynamoDBMetricPoint[] = [];
  const now = Date.now();
  for (const metric of metricNames) {
    for (let i = 0; i < hours * 60; i++) {
      points.push({
        timestamp: new Date(now - i * 60000).toISOString(),
        metricName: metric,
        value: Math.random() * 100,
        labels: { table_name: 'Users', region: 'us-east-1' },
      });
    }
  }
  return points;
};

export const dbMonitoringAwsDynamodbApi = {
  async listInstances(): Promise<AwsDynamodbInstanceListResult> {
    if (config.useMock) return { instances: mockInstances, total: mockInstances.length };
    return iamClient.get(DB_AWS_DYNAMODB_ENDPOINTS.LIST_INSTANCES);
  },

  async getInstance(id: string): Promise<AwsDynamodbInstance> {
    if (config.useMock) return mockInstances[0];
    return iamClient.get(DB_AWS_DYNAMODB_ENDPOINTS.GET_INSTANCE(id));
  },

  async getOverviewStats(): Promise<AwsDynamodbOverviewStats> {
    if (config.useMock) return mockOverviewStats;
    return iamClient.get(DB_AWS_DYNAMODB_ENDPOINTS.GET_OVERVIEW_STATS);
  },

  async listTables(params?: { region?: string; instanceId?: string; billingMode?: string; page?: number; pageSize?: number }): Promise<DynamoDBTableListResult> {
    if (config.useMock) {
      let filtered = [...mockTables];
      if (params?.region) filtered = filtered.filter((t) => t.region === params.region);
      if (params?.billingMode) filtered = filtered.filter((t) => t.billingMode === params.billingMode);
      const page = params?.page ?? 1;
      const pageSize = params?.pageSize ?? 20;
      return { items: filtered.slice((page - 1) * pageSize, page * pageSize), total: filtered.length };
    }
    const query = new URLSearchParams();
    if (params?.region) query.set('region', params.region);
    if (params?.instanceId) query.set('instanceId', params.instanceId);
    if (params?.billingMode) query.set('billingMode', params.billingMode);
    if (params?.page) query.set('page', String(params.page));
    if (params?.pageSize) query.set('pageSize', String(params.pageSize));
    return iamClient.get(`${DB_AWS_DYNAMODB_ENDPOINTS.LIST_TABLES}?${query.toString()}`);
  },

  async getTable(tableId: string): Promise<DynamoDBTable> {
    if (config.useMock) return mockTables[0];
    return iamClient.get(DB_AWS_DYNAMODB_ENDPOINTS.GET_TABLE(tableId));
  },

  async getTableMetrics(tableId: string, params: { metricNames: string[]; from?: string; to?: string; step?: number; rollup?: string }): Promise<DynamoDBMetricPoint[]> {
    if (config.useMock) return generateMockMetrics(params.metricNames);
    const query = new URLSearchParams({ metricNames: params.metricNames.join(',') });
    if (params.from) query.set('from', params.from);
    if (params.to) query.set('to', params.to);
    if (params.step) query.set('step', String(params.step));
    if (params.rollup) query.set('rollup', params.rollup);
    return iamClient.get(`${DB_AWS_DYNAMODB_ENDPOINTS.GET_TABLE_METRICS(tableId)}?${query.toString()}`);
  },

  async getTableIndexes(tableId: string, params?: { indexName?: string; from?: string; to?: string }): Promise<DynamoDBIndexMetrics> {
    if (config.useMock) {
      return {
        table: 'Users',
        indexes: [{ indexName: 'EmailIndex', status: 'ACTIVE', metrics: generateMockMetrics(['consumed_read_capacity_units']) }],
      };
    }
    const query = new URLSearchParams();
    if (params?.indexName) query.set('indexName', params.indexName);
    if (params?.from) query.set('from', params.from);
    if (params?.to) query.set('to', params.to);
    return iamClient.get(`${DB_AWS_DYNAMODB_ENDPOINTS.GET_TABLE_INDEXES(tableId)}?${query.toString()}`);
  },

  async getTableCapacity(tableId: string, params?: { from?: string; to?: string }): Promise<DynamoDBCapacityData> {
    if (config.useMock) {
      return {
        tableName: 'Users',
        billingMode: 'PAY_PER_REQUEST',
        consumed: generateMockMetrics(['consumed_read_capacity_units', 'consumed_write_capacity_units']),
        provisioned: generateMockMetrics(['provisioned_read_capacity_units', 'provisioned_write_capacity_units']),
        autoScalingConfig: {},
      };
    }
    const query = new URLSearchParams();
    if (params?.from) query.set('from', params.from);
    if (params?.to) query.set('to', params.to);
    return iamClient.get(`${DB_AWS_DYNAMODB_ENDPOINTS.GET_TABLE_CAPACITY(tableId)}?${query.toString()}`);
  },

  async getTableAlerts(tableId: string): Promise<DynamoDBAlertRule[]> {
    if (config.useMock) {
      return [
        { id: 'alert-001', name: 'High Read Throttle', ruleType: 'THROTTLE', metricName: 'read_throttle_events', operator: 'gt', threshold: 100, durationSeconds: 300, state: 'OK', severity: 'warning', enabled: true, evaluationCount: 1440, triggerCount: 3, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
      ];
    }
    return iamClient.get(DB_AWS_DYNAMODB_ENDPOINTS.GET_TABLE_ALERTS(tableId));
  },

  async createAlert(tableId: string, rule: Partial<DynamoDBAlertRule>): Promise<DynamoDBAlertRule> {
    if (config.useMock) return { ...rule, id: 'alert-new', state: 'OK', evaluationCount: 0, triggerCount: 0, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } as DynamoDBAlertRule;
    return iamClient.post(DB_AWS_DYNAMODB_ENDPOINTS.CREATE_ALERT(tableId), rule);
  },
};

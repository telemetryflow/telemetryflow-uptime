import {
  DYNAMODB_TABLE_REPOSITORY,
} from '../db-aws-dynamodb/domain/repositories/IDynamoDBTableRepository';
import {
  DYNAMODB_ALERT_RULE_REPOSITORY,
} from '../db-aws-dynamodb/domain/repositories/IDynamoDBAlertRuleRepository';
import {
  DYNAMODB_METADATA_REPOSITORY,
  DynamoDBMetadataSnapshot,
} from '../db-aws-dynamodb/domain/repositories/IDynamoDBMetadataRepository';
import {
  DYNAMODB_METRICS_REPOSITORY,
  DynamoDBMetricPoint,
  DynamoDBMetricInsert,
} from '../db-aws-dynamodb/domain/repositories/IDynamoDBMetricsRepository';

describe('DynamoDB Repository DI Tokens', () => {
  it('each token is a unique Symbol', () => {
    expect(typeof DYNAMODB_TABLE_REPOSITORY).toBe('symbol');
    expect(typeof DYNAMODB_ALERT_RULE_REPOSITORY).toBe('symbol');
    expect(typeof DYNAMODB_METADATA_REPOSITORY).toBe('symbol');
    expect(typeof DYNAMODB_METRICS_REPOSITORY).toBe('symbol');

    const tokens = new Set<symbol>([
      DYNAMODB_TABLE_REPOSITORY,
      DYNAMODB_ALERT_RULE_REPOSITORY,
      DYNAMODB_METADATA_REPOSITORY,
      DYNAMODB_METRICS_REPOSITORY,
    ]);
    expect(tokens.size).toBe(4);
  });

  it('symbols carry a human-readable description', () => {
    expect(DYNAMODB_TABLE_REPOSITORY.toString()).toContain('DYNAMODB_TABLE_REPOSITORY');
    expect(DYNAMODB_ALERT_RULE_REPOSITORY.toString()).toContain('DYNAMODB_ALERT_RULE_REPOSITORY');
    expect(DYNAMODB_METADATA_REPOSITORY.toString()).toContain('DYNAMODB_METADATA_REPOSITORY');
    expect(DYNAMODB_METRICS_REPOSITORY.toString()).toContain('DYNAMODB_METRICS_REPOSITORY');
  });
});

describe('DynamoDB Metric Data Shapes', () => {
  it('DynamoDBMetricPoint describes a queryable metric sample', () => {
    const point: DynamoDBMetricPoint = {
      timestamp: '2025-01-01T00:00:00Z',
      metricName: 'ConsumedReadCapacityUnits',
      value: 42,
      labels: { tableName: 'orders', region: 'us-east-1' },
    };
    expect(point.metricName).toBe('ConsumedReadCapacityUnits');
    expect(point.value).toBe(42);
    expect(point.labels.tableName).toBe('orders');
  });

  it('DynamoDBMetricPoint labels can be empty for org-wide metrics', () => {
    const point: DynamoDBMetricPoint = {
      timestamp: '2025-01-01T00:00:00Z',
      metricName: 'AccountProvisionedReadCapacityUnits',
      value: 100,
      labels: {},
    };
    expect(Object.keys(point.labels)).toHaveLength(0);
  });

  it('DynamoDBMetricInsert describes a full metric write payload', () => {
    const insert: DynamoDBMetricInsert = {
      timestamp: '2025-01-01T00:00:00Z',
      tenantId: 'tenant-1',
      organizationId: 'org-1',
      workspaceId: 'ws-1',
      instanceId: 'inst-1',
      region: 'us-east-1',
      tableName: 'orders',
      metricName: 'ConsumedReadCapacityUnits',
      metricValue: 12.5,
      collectedAt: '2025-01-01T00:00:05Z',
    };
    expect(insert.metricName).toBe('ConsumedReadCapacityUnits');
    expect(insert.metricValue).toBe(12.5);
    expect(insert.indexName).toBeUndefined();
    expect(insert.dimensions).toBeUndefined();
  });

  it('DynamoDBMetricInsert supports optional GSI-level dimensions', () => {
    const insert: DynamoDBMetricInsert = {
      timestamp: '2025-01-01T00:00:00Z',
      tenantId: 'tenant-1',
      organizationId: 'org-1',
      workspaceId: 'ws-1',
      instanceId: 'inst-1',
      region: 'us-east-1',
      tableName: 'orders',
      indexName: 'gsi1',
      metricName: 'ConsumedWriteCapacityUnits',
      metricValue: 5,
      metricStat: 'Sum',
      dimensions: { operation: 'PutItem' },
      collectedAt: '2025-01-01T00:00:05Z',
    };
    expect(insert.indexName).toBe('gsi1');
    expect(insert.metricStat).toBe('Sum');
    expect(insert.dimensions?.operation).toBe('PutItem');
  });
});

describe('DynamoDBMetadataSnapshot Shape', () => {
  it('captures a complete point-in-time table description', () => {
    const snapshot: DynamoDBMetadataSnapshot = {
      snapshotId: 'snap-1',
      timestamp: new Date('2025-01-01T00:00:00Z'),
      tenantId: 'tenant-1',
      organizationId: 'org-1',
      workspaceId: 'ws-1',
      instanceId: 'inst-1',
      region: 'us-east-1',
      tableName: 'orders',
      tableArn: 'arn:aws:dynamodb:us-east-1:1:table/orders',
      tableStatus: 'ACTIVE',
      billingMode: 'PAY_PER_REQUEST',
      tableClass: 'STANDARD',
      itemCount: 1000,
      sizeBytes: 4096,
      keySchema: '[{"AttributeName":"id","KeyType":"HASH"}]',
      attributeDefinitions: '[{"AttributeName":"id","AttributeType":"S"}]',
      gsiConfig: '[]',
      lsiConfig: '[]',
      replicaRegions: '[]',
      autoScalingConfig: '{}',
      streamEnabled: true,
      streamArn: 'arn:aws:dynamodb:us-east-1:1:table/orders/stream/x',
      streamViewType: 'NEW_AND_OLD_IMAGES',
      sseEnabled: false,
      pointInTimeRecovery: true,
      ttlEnabled: false,
      ttlAttribute: '',
      tags: '{"env":"prod"}',
      version: 1,
    };
    expect(snapshot.tableName).toBe('orders');
    expect(snapshot.itemCount).toBe(1000);
    expect(snapshot.streamEnabled).toBe(true);
    expect(snapshot.pointInTimeRecovery).toBe(true);
  });
});

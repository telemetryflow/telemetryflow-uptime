import { DynamoDBTable } from '../db-aws-dynamodb/domain/aggregates/DynamoDBTable';
import { DynamoDBAlertRule, AlertRuleState, AlertRuleType, AlertSeverity, AlertOperator } from '../db-aws-dynamodb/domain/entities/DynamoDBAlertRule';
import { GSIConfig } from '../db-aws-dynamodb/domain/value-objects/GSIConfig';
import { ReplicaStatus } from '../db-aws-dynamodb/domain/value-objects/ReplicaStatus';
import { StreamConfig } from '../db-aws-dynamodb/domain/value-objects/StreamConfig';
import { TableCapacity } from '../db-aws-dynamodb/domain/value-objects/TableCapacity';
import { DynamoDBMetricsScheduler } from '../db-aws-dynamodb/application/schedulers/DynamoDBMetrics.scheduler';
import { DynamoDBMetadataScheduler } from '../db-aws-dynamodb/application/schedulers/DynamoDBMetadata.scheduler';
import { DynamoDBAlertEvaluatorScheduler } from '../db-aws-dynamodb/application/schedulers/DynamoDBAlertEvaluator.scheduler';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

const baseTableParams = {
  name: 'test-table',
  instanceId: 'inst-1',
  region: 'us-east-1',
  tableStatus: 'ACTIVE',
  billingMode: 'PAY_PER_REQUEST',
  tableClass: 'STANDARD',
  itemCount: 1000,
  sizeBytes: 2048,
  keySchema: [{ attributeName: 'pk', keyType: 'HASH' }],
  attributeDefinitions: [{ attributeName: 'pk', attributeType: 'S' }],
  gsiConfig: [],
  lsiConfig: [],
  replicaRegions: [],
  autoScalingConfig: {},
  streamEnabled: false,
  sseEnabled: true,
  pointInTimeRecovery: true,
  ttlEnabled: false,
  tags: {},
  provider: 'aws',
  organizationId: ORG_ID,
};

describe('DynamoDBTable Aggregate', () => {
  it('register creates table with defaults', () => {
    const table = DynamoDBTable.register(baseTableParams);
    expect(table.id).toBeDefined();
    expect(table.name).toBe('test-table');
    expect(table.organizationId).toBe(ORG_ID);
    expect(table.createdAt).toBeInstanceOf(Date);
    const events = table.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toHaveProperty('eventName', 'DynamoDBTableRegistered');
  });

  it('reconstitute restores table from props', () => {
    const table = DynamoDBTable.reconstitute({
      ...baseTableParams,
      id: 'tbl-1',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    expect(table.id).toBe('tbl-1');
    expect(table.getDomainEvents()).toHaveLength(0);
  });

  it('updateFromAws updates fields', () => {
    const table = DynamoDBTable.register(baseTableParams);
    table.updateFromAws({
      tableStatus: 'UPDATING',
      itemCount: 2000,
      sizeBytes: 4096,
      streamEnabled: true,
      streamArn: 'arn:stream',
    });
    expect(table.tableStatus).toBe('UPDATING');
    expect(table.itemCount).toBe(2000);
    expect(table.streamEnabled).toBe(true);
    expect(table.lastSeenAt).toBeInstanceOf(Date);
  });

  it('computed properties', () => {
    const table = DynamoDBTable.register({
      ...baseTableParams,
      replicaRegions: [{ regionName: 'eu-west-1' }],
      gsiConfig: [{ indexName: 'gsi-1' }],
      billingMode: 'PROVISIONED',
    });
    expect(table.isGlobalTable).toBe(true);
    expect(table.hasGSI).toBe(true);
    expect(table.isProvisioned).toBe(true);
    expect(table.hasStream).toBe(false);
  });

  it('sizeReadable formats correctly', () => {
    const table = DynamoDBTable.register({ ...baseTableParams, sizeBytes: 1536 });
    expect(table.sizeReadable).toContain('KB');
    const tableGB = DynamoDBTable.register({ ...baseTableParams, sizeBytes: 2 * 1024 * 1024 * 1024 });
    expect(tableGB.sizeReadable).toContain('GB');
  });

  it('isDeregistered', () => {
    const table = DynamoDBTable.register(baseTableParams);
    expect(table.isDeregistered()).toBe(false);
  });

  it('clearDomainEvents', () => {
    const table = DynamoDBTable.register(baseTableParams);
    table.clearDomainEvents();
    expect(table.getDomainEvents()).toHaveLength(0);
  });
});

describe('DynamoDBAlertRule Entity', () => {
  it('create with defaults', () => {
    const rule = DynamoDBAlertRule.create({
      name: 'throttle-alert',
      tableId: 'tbl-1',
      ruleType: AlertRuleType.THROTTLE,
      metricName: 'ThrottledRequests',
      operator: AlertOperator.GT,
      threshold: 100,
      durationSeconds: 60,
      severity: AlertSeverity.WARNING,
      enabled: true,
      notificationChannels: [],
      labels: {},
      annotations: {},
      organizationId: ORG_ID,
    });
    expect(rule.id).toBeDefined();
    expect(rule.state).toBe(AlertRuleState.OK);
    expect(rule.evaluationCount).toBe(0);
    expect(rule.triggerCount).toBe(0);
  });

  it('evaluate triggers OK -> FIRING', () => {
    const rule = DynamoDBAlertRule.create({
      name: 'test', tableId: 'tbl-1', ruleType: AlertRuleType.THROTTLE,
      metricName: 'm', operator: AlertOperator.GT, threshold: 50,
      durationSeconds: 60, severity: AlertSeverity.CRITICAL, enabled: true,
      notificationChannels: [], labels: {}, annotations: {}, organizationId: ORG_ID,
    });
    const breached = rule.evaluate(100);
    expect(breached).toBe(true);
    expect(rule.state).toBe(AlertRuleState.FIRING);
    expect(rule.triggerCount).toBe(1);
    expect(rule.getDomainEvents()).toHaveLength(1);
  });

  it('evaluate resolves FIRING -> RESOLVED', () => {
    const rule = DynamoDBAlertRule.create({
      name: 'test', tableId: 'tbl-1', ruleType: AlertRuleType.THROTTLE,
      metricName: 'm', operator: AlertOperator.GT, threshold: 50,
      durationSeconds: 60, severity: AlertSeverity.CRITICAL, enabled: true,
      notificationChannels: [], labels: {}, annotations: {}, organizationId: ORG_ID,
    });
    rule.evaluate(100);
    rule.clearDomainEvents();
    const breached = rule.evaluate(10);
    expect(breached).toBe(false);
    expect(rule.state).toBe(AlertRuleState.RESOLVED);
    expect(rule.getDomainEvents()).toHaveLength(1);
  });

  it('evaluate RESOLVED -> OK when not breached', () => {
    const rule = DynamoDBAlertRule.create({
      name: 'test', tableId: 'tbl-1', ruleType: AlertRuleType.THROTTLE,
      metricName: 'm', operator: AlertOperator.GT, threshold: 50,
      durationSeconds: 60, severity: AlertSeverity.CRITICAL, enabled: true,
      notificationChannels: [], labels: {}, annotations: {}, organizationId: ORG_ID,
    });
    rule.evaluate(100);
    rule.evaluate(10);
    rule.clearDomainEvents();
    rule.evaluate(10);
    expect(rule.state).toBe(AlertRuleState.OK);
  });

  it('evaluate all operators', () => {
    const testOp = (op: AlertOperator, value: number, threshold: number) => {
      const rule = DynamoDBAlertRule.create({
        name: 'test', tableId: 't', ruleType: AlertRuleType.THROTTLE,
        metricName: 'm', operator: op, threshold, durationSeconds: 60,
        severity: AlertSeverity.INFO, enabled: true, notificationChannels: [],
        labels: {}, annotations: {}, organizationId: ORG_ID,
      });
      return rule.evaluate(value);
    };
    expect(testOp(AlertOperator.GT, 11, 10)).toBe(true);
    expect(testOp(AlertOperator.GT, 10, 10)).toBe(false);
    expect(testOp(AlertOperator.GTE, 10, 10)).toBe(true);
    expect(testOp(AlertOperator.LT, 9, 10)).toBe(true);
    expect(testOp(AlertOperator.LTE, 10, 10)).toBe(true);
    expect(testOp(AlertOperator.EQ, 10, 10)).toBe(true);
    expect(testOp(AlertOperator.NEQ, 11, 10)).toBe(true);
  });

  it('reconstitute', () => {
    const rule = DynamoDBAlertRule.reconstitute({
      id: 'r-1', name: 'test', tableId: 't', ruleType: AlertRuleType.THROTTLE,
      metricName: 'm', operator: AlertOperator.GT, threshold: 10,
      durationSeconds: 60, state: AlertRuleState.OK, evaluationCount: 5,
      triggerCount: 1, enabled: true, severity: AlertSeverity.INFO,
      notificationChannels: [], labels: {}, annotations: {},
      organizationId: ORG_ID, createdAt: new Date(), updatedAt: new Date(),
    });
    expect(rule.id).toBe('r-1');
    expect(rule.evaluationCount).toBe(5);
  });
});

describe('GSIConfig VO', () => {
  it('constructor and computed properties', () => {
    const gsi = new GSIConfig({
      indexName: 'gsi-1',
      keySchema: [],
      projectionType: 'ALL',
      status: 'ACTIVE',
      itemCount: 100,
      sizeBytes: 2048,
    });
    expect(gsi.isActive).toBe(true);
    expect(gsi.isCreating).toBe(false);
    expect(gsi.sizeReadable).toContain('KB');
  });

  it('toObject', () => {
    const gsi = new GSIConfig({
      indexName: 'gsi-1', keySchema: [], projectionType: 'ALL',
      status: 'CREATING', itemCount: 0, sizeBytes: 0,
    });
    const obj = gsi.toObject();
    expect(obj.indexName).toBe('gsi-1');
    expect(obj.status).toBe('CREATING');
  });
});

describe('ReplicaStatus VO', () => {
  it('active and healthy', () => {
    const r = new ReplicaStatus({ region: 'us-east-1', status: 'ACTIVE', replicationLatencyMs: 100, pendingCount: 0 });
    expect(r.isActive).toBe(true);
    expect(r.isHealthy).toBe(true);
    expect(r.healthColor).toBe('green');
    expect(r.latencyReadable).toContain('ms');
  });

  it('unhealthy when latency high', () => {
    const r = new ReplicaStatus({ region: 'eu-west-1', status: 'ACTIVE', replicationLatencyMs: 10000, pendingCount: 5 });
    expect(r.isHealthy).toBe(false);
    expect(r.healthColor).toBe('yellow');
    expect(r.latencyReadable).toContain('s');
  });

  it('yellow health color', () => {
    const r = new ReplicaStatus({ region: 'eu-west-1', status: 'ACTIVE', replicationLatencyMs: 10000, pendingCount: 0 });
    expect(r.healthColor).toBe('yellow');
  });

  it('red health color for non-active', () => {
    const r = new ReplicaStatus({ region: 'eu-west-1', status: 'CREATING', replicationLatencyMs: 100, pendingCount: 0 });
    expect(r.healthColor).toBe('red');
  });

  it('toObject', () => {
    const r = new ReplicaStatus({ region: 'us-east-1', status: 'ACTIVE', replicationLatencyMs: 100, pendingCount: 0 });
    expect(r.toObject().region).toBe('us-east-1');
  });
});

describe('StreamConfig VO', () => {
  it('healthy', () => {
    const s = new StreamConfig({
      streamArn: 'arn:stream', streamEnabled: true, viewType: 'NEW_AND_OLD_IMAGES',
      iteratorAgeMs: 500, shardCount: 4,
    });
    expect(s.isHealthy).toBe(true);
    expect(s.healthColor).toBe('green');
    expect(s.iteratorAgeReadable).toContain('ms');
  });

  it('unhealthy with high age', () => {
    const s = new StreamConfig({
      streamArn: 'arn', streamEnabled: true, viewType: 'KEYS_ONLY',
      iteratorAgeMs: 60000, shardCount: 4,
    });
    expect(s.isHealthy).toBe(false);
    expect(s.healthColor).toBe('red');
    expect(s.iteratorAgeReadable).toContain('m');
  });

  it('yellow health color', () => {
    const s = new StreamConfig({
      streamArn: 'arn', streamEnabled: true, viewType: 'KEYS_ONLY',
      iteratorAgeMs: 5000, shardCount: 4,
    });
    expect(s.healthColor).toBe('yellow');
    expect(s.iteratorAgeReadable).toContain('s');
  });

  it('toObject', () => {
    const s = new StreamConfig({
      streamArn: 'arn', streamEnabled: true, viewType: 'NEW_IMAGE',
      iteratorAgeMs: 0, shardCount: 1,
    });
    expect(s.toObject().streamArn).toBe('arn');
  });
});

describe('TableCapacity VO', () => {
  it('provisioned utilization', () => {
    const c = new TableCapacity({
      provisionedRCU: 100, provisionedWCU: 50,
      consumedRCU: 81, consumedWCU: 41,
      billingMode: 'PROVISIONED',
    });
    expect(c.readUtilizationPct).toBe(81);
    expect(c.writeUtilizationPct).toBe(82);
    expect(c.isReadThrottled).toBe(false);
    expect(c.isWriteThrottled).toBe(false);
    expect(c.isCapacityWarning).toBe(true);
  });

  it('throttled', () => {
    const c = new TableCapacity({
      provisionedRCU: 100, provisionedWCU: 50,
      consumedRCU: 150, consumedWCU: 60,
      billingMode: 'PROVISIONED',
    });
    expect(c.isReadThrottled).toBe(true);
    expect(c.isWriteThrottled).toBe(true);
  });

  it('pay per request returns 0 utilization', () => {
    const c = new TableCapacity({
      provisionedRCU: 0, provisionedWCU: 0,
      consumedRCU: 100, consumedWCU: 50,
      billingMode: 'PAY_PER_REQUEST',
    });
    expect(c.readUtilizationPct).toBe(0);
    expect(c.writeUtilizationPct).toBe(0);
  });

  it('toObject and fromObject', () => {
    const c = new TableCapacity({
      provisionedRCU: 100, provisionedWCU: 50,
      consumedRCU: 80, consumedWCU: 40,
      billingMode: 'PROVISIONED',
    });
    const obj = c.toObject();
    expect(obj.provisionedRCU).toBe(100);
    const restored = TableCapacity.fromObject(obj as unknown as Record<string, unknown>);
    expect(restored.readUtilizationPct).toBe(80);
  });
});

describe('DynamoDB Schedulers', () => {
  it('DynamoDBMetricsScheduler can be constructed', () => {
    const mockBus = { execute: jest.fn() };
    const scheduler = new DynamoDBMetricsScheduler(mockBus as any);
    expect(scheduler).toBeDefined();
  });

  it('DynamoDBMetadataScheduler can be constructed', () => {
    const mockBus = { execute: jest.fn() };
    const scheduler = new DynamoDBMetadataScheduler(mockBus as any);
    expect(scheduler).toBeDefined();
  });

  it('DynamoDBAlertEvaluatorScheduler can be constructed', () => {
    const mockBus = { execute: jest.fn() };
    const scheduler = new DynamoDBAlertEvaluatorScheduler(mockBus as any);
    expect(scheduler).toBeDefined();
  });
});

describe('DynamoDB Events Index', () => {
  it('exports all events', () => {
    const events = require('../domain/events/index');
    expect(events.DynamoDBBillingModeChangedEvent).toBeDefined();
    expect(events.DynamoDBCapacityWarningEvent).toBeDefined();
    expect(events.DynamoDBReplicationLagEvent).toBeDefined();
    expect(events.DynamoDBTableConfigChangedEvent).toBeDefined();
    expect(events.DynamoDBThrottleSpikeEvent).toBeDefined();
  });
});

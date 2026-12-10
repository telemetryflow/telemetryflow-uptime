import { DatabaseInstance } from '../db-inventory/domain/aggregates/DatabaseInstance';
import { MonitoringRule } from '../db-inventory/domain/entities/MonitoringRule';
import { InstanceTag } from '../db-inventory/domain/entities/InstanceTag';
import { DatabaseTypeEnum, DatabaseTypeHelpers } from '../db-inventory/domain/value-objects/DatabaseType';
import { CredentialEnvelope } from '../db-inventory/domain/value-objects/CredentialEnvelope';
import { DatabaseInstanceId } from '../db-inventory/domain/value-objects/DatabaseInstanceId';
import { defaultCollectionConfig } from '../db-inventory/domain/value-objects/CollectionConfig';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('DatabaseInstance Aggregate', () => {
  const baseParams = {
    id: new DatabaseInstanceId('b0000000-0000-0000-0000-000000000001'),
    name: 'test-db',
    type: DatabaseTypeEnum.POSTGRESQL as DatabaseTypeEnum,
    host: 'localhost',
    port: 5432,
    provider: 'self-hosted' as any,
    connectionConfig: {} as any,
    collectionConfig: defaultCollectionConfig(),
    metadata: {},
    organizationId: ORG_ID,
  };

  it('register creates instance with defaults', () => {
    const inst = DatabaseInstance.register(baseParams);
    expect(inst.id.value).toBe('b0000000-0000-0000-0000-000000000001');
    expect(inst.name).toBe('test-db');
    expect(inst.type).toBe(DatabaseTypeEnum.POSTGRESQL);
    expect(inst.status).toBe('unknown');
    expect(inst.errorCount).toBe(0);
    expect(inst.tags).toEqual([]);
    expect(inst.rules).toEqual([]);
  });

  it('register with optional fields', () => {
    const inst = DatabaseInstance.register({
      ...baseParams,
      displayName: 'My DB',
      databaseName: 'mydb',
      version: '15.2',
      region: 'us-east-1',
      environment: 'production' as any,
      tags: [InstanceTag.create({ id: 't1', instanceId: 'b0000000-0000-0000-0000-000000000001', key: 'env', value: 'prod' })],
      agentId: 'agent-1',
    });
    expect(inst.displayName).toBe('My DB');
    expect(inst.databaseName).toBe('mydb');
    expect(inst.version).toBe('15.2');
    expect(inst.tags).toHaveLength(1);
    expect(inst.agentId).toBe('agent-1');
  });

  it('reconstitute restores instance', () => {
    const inst = DatabaseInstance.reconstitute({
      ...baseParams,
      status: 'online' as any,
      errorCount: 5,
      tags: [],
      rules: [],
      collectionConfig: {} as any,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    expect(inst.status).toBe('online');
    expect(inst.errorCount).toBe(5);
  });

  it('getProps returns all properties', () => {
    const inst = DatabaseInstance.register(baseParams);
    const props = inst.getProps();
    expect(props.name).toBe('test-db');
    expect(props.organizationId).toBe(ORG_ID);
  });

  it('markOnline', () => {
    const inst = DatabaseInstance.register(baseParams);
    inst.markOnline('15.2', { wal: 'enabled' });
    expect(inst.status).toBe('online');
    expect(inst.version).toBe('15.2');
    expect(inst.lastSeenAt).toBeInstanceOf(Date);
    expect(inst.errorCount).toBe(0);
  });

  it('markOffline', () => {
    const inst = DatabaseInstance.register(baseParams);
    inst.markOffline();
    expect(inst.status).toBe('offline');
  });

  it('markDegraded', () => {
    const inst = DatabaseInstance.register(baseParams);
    inst.markDegraded('High latency');
    expect(inst.status).toBe('degraded');
    expect(inst.lastError).toBe('High latency');
  });

  it('startMaintenance / endMaintenance', () => {
    const inst = DatabaseInstance.register(baseParams);
    const until = new Date(Date.now() + 3600000);
    inst.startMaintenance(until);
    expect(inst.status).toBe('maintenance');
    expect(inst.maintenanceUntil).toBe(until);
    inst.endMaintenance();
    expect(inst.status).toBe('unknown');
    expect(inst.maintenanceUntil).toBeUndefined();
  });

  it('incrementError / resetErrors', () => {
    const inst = DatabaseInstance.register(baseParams);
    inst.incrementError('conn refused');
    inst.incrementError('timeout');
    expect(inst.errorCount).toBe(2);
    expect(inst.lastError).toBe('timeout');
    inst.resetErrors();
    expect(inst.errorCount).toBe(0);
    expect(inst.lastError).toBeUndefined();
  });

  it('addTag / removeTag', () => {
    const inst = DatabaseInstance.register(baseParams);
    inst.addTag('env', 'prod');
    expect(inst.tags).toHaveLength(1);
    expect(inst.tags[0].key).toBe('env');
    inst.addTag('env', 'staging');
    expect(inst.tags).toHaveLength(1);
    expect(inst.tags[0].value).toBe('staging');
    inst.addTag('team', 'backend');
    expect(inst.tags).toHaveLength(2);
    inst.removeTag('env');
    expect(inst.tags).toHaveLength(1);
  });

  it('replaceTags', () => {
    const inst = DatabaseInstance.register(baseParams);
    inst.addTag('old', 'val');
    inst.replaceTags([{ key: 'new', value: 'tag' }]);
    expect(inst.tags).toHaveLength(1);
    expect(inst.tags[0].key).toBe('new');
  });

  it('isAzure / isAWS / isAtlas', () => {
    const make = (provider: string) =>
      DatabaseInstance.register({ ...baseParams, provider: provider as any });

    expect(make('azure-sql').isAzure()).toBe(true);
    expect(make('aws-rds').isAWS()).toBe(true);
    expect(make('mongodb-atlas').isAtlas()).toBe(true);
    expect(make('self-hosted').isAzure()).toBe(false);
    expect(make('self-hosted').isAWS()).toBe(false);
  });
});

describe('MonitoringRule Entity', () => {
  it('create and getters', () => {
    const rule = MonitoringRule.create({
      id: 'r-1',
      instanceId: 'inst-1',
      metricName: 'cpu',
      operator: 'gt' as any,
      threshold: 80,
      durationSeconds: 60,
      severity: 'critical' as any,
      enabled: true,
      notificationChannelIds: ['ch-1'],
      cooldownSeconds: 300,
      organizationId: ORG_ID,
    });
    expect(rule.id).toBe('r-1');
    expect(rule.instanceId).toBe('inst-1');
    expect(rule.metricName).toBe('cpu');
    expect(rule.operator).toBe('gt');
    expect(rule.threshold).toBe(80);
    expect(rule.enabled).toBe(true);
  });

  it('enable / disable', () => {
    const rule = MonitoringRule.create({
      id: 'r-1', instanceId: 'i', metricName: 'm', operator: 'gt' as any,
      threshold: 10, durationSeconds: 0, severity: 'info' as any, enabled: true,
      notificationChannelIds: [], cooldownSeconds: 0, organizationId: ORG_ID,
    });
    rule.disable();
    expect(rule.enabled).toBe(false);
    rule.enable();
    expect(rule.enabled).toBe(true);
  });

  it('isInCooldown', () => {
    const rule = MonitoringRule.create({
      id: 'r-1', instanceId: 'i', metricName: 'm', operator: 'gt' as any,
      threshold: 10, durationSeconds: 0, severity: 'info' as any, enabled: true,
      notificationChannelIds: [], cooldownSeconds: 3600, organizationId: ORG_ID,
    });
    expect(rule.isInCooldown()).toBe(false);
    rule.update({ lastTriggeredAt: new Date() } as any);
    expect(rule.isInCooldown()).toBe(true);
  });

  it('evaluate all operators', () => {
    const make = (op: string, threshold: number) =>
      MonitoringRule.create({
        id: 'r', instanceId: 'i', metricName: 'm', operator: op as any,
        threshold, durationSeconds: 0, severity: 'info' as any, enabled: true,
        notificationChannelIds: [], cooldownSeconds: 0, organizationId: ORG_ID,
      });
    expect(make('gt', 10).evaluate(11)).toBe(true);
    expect(make('gt', 10).evaluate(10)).toBe(false);
    expect(make('gte', 10).evaluate(10)).toBe(true);
    expect(make('lt', 10).evaluate(9)).toBe(true);
    expect(make('lte', 10).evaluate(10)).toBe(true);
    expect(make('eq', 10).evaluate(10)).toBe(true);
    expect(make('neq', 10).evaluate(11)).toBe(true);
    expect(make('neq', 10).evaluate(10)).toBe(false);
    expect(make('unknown' as any, 10).evaluate(5)).toBe(false);
  });

  it('getProps returns spread copy', () => {
    const rule = MonitoringRule.create({
      id: 'r-1', instanceId: 'inst-1', metricName: 'cpu', operator: 'gt' as any,
      threshold: 80, durationSeconds: 60, severity: 'critical' as any, enabled: true,
      notificationChannelIds: ['ch-1'], cooldownSeconds: 300, organizationId: ORG_ID,
      description: 'High CPU',
    });
    const props = rule.getProps();
    expect(props.id).toBe('r-1');
    expect(props.instanceId).toBe('inst-1');
    expect(props.metricName).toBe('cpu');
    expect(props.operator).toBe('gt');
    expect(props.threshold).toBe(80);
    expect(props.durationSeconds).toBe(60);
    expect(props.severity).toBe('critical');
    expect(props.enabled).toBe(true);
    expect(props.notificationChannelIds).toEqual(['ch-1']);
    expect(props.cooldownSeconds).toBe(300);
    expect(props.description).toBe('High CPU');
    expect(props.organizationId).toBe(ORG_ID);
  });

  it('all getters return correct values', () => {
    const rule = MonitoringRule.create({
      id: 'r-2', instanceId: 'i-2', metricName: 'mem', operator: 'lt' as any,
      threshold: 10, durationSeconds: 30, severity: 'warning' as any, enabled: false,
      notificationChannelIds: ['ch-2', 'ch-3'], cooldownSeconds: 600, organizationId: ORG_ID,
      description: 'Low memory',
      lastTriggeredAt: new Date('2026-01-01'),
    });
    expect(rule.durationSeconds).toBe(30);
    expect(rule.severity).toBe('warning');
    expect(rule.notificationChannelIds).toEqual(['ch-2', 'ch-3']);
    expect(rule.cooldownSeconds).toBe(600);
    expect(rule.description).toBe('Low memory');
    expect(rule.lastTriggeredAt).toEqual(new Date('2026-01-01'));
    expect(rule.organizationId).toBe(ORG_ID);
  });

  it('update merges properties', () => {
    const rule = MonitoringRule.create({
      id: 'r-1', instanceId: 'i', metricName: 'm', operator: 'gt' as any,
      threshold: 10, durationSeconds: 0, severity: 'info' as any, enabled: true,
      notificationChannelIds: [], cooldownSeconds: 0, organizationId: ORG_ID,
    });
    rule.update({ threshold: 50, metricName: 'updated_metric' });
    expect(rule.threshold).toBe(50);
    expect(rule.metricName).toBe('updated_metric');
  });

  it('isInCooldown returns false when cooldown is 0', () => {
    const rule = MonitoringRule.create({
      id: 'r-1', instanceId: 'i', metricName: 'm', operator: 'gt' as any,
      threshold: 10, durationSeconds: 0, severity: 'info' as any, enabled: true,
      notificationChannelIds: [], cooldownSeconds: 0, organizationId: ORG_ID,
      lastTriggeredAt: new Date(),
    });
    expect(rule.isInCooldown()).toBe(false);
  });

  it('isInCooldown returns false when lastTriggeredAt is long ago', () => {
    const rule = MonitoringRule.create({
      id: 'r-1', instanceId: 'i', metricName: 'm', operator: 'gt' as any,
      threshold: 10, durationSeconds: 0, severity: 'info' as any, enabled: true,
      notificationChannelIds: [], cooldownSeconds: 300, organizationId: ORG_ID,
      lastTriggeredAt: new Date(Date.now() - 600000),
    });
    expect(rule.isInCooldown()).toBe(false);
  });
});

describe('InstanceTag Entity', () => {
  it('create', () => {
    const tag = InstanceTag.create({ id: 't-1', instanceId: 'i-1', key: 'env', value: 'prod' });
    expect(tag.id).toBe('t-1');
    expect(tag.key).toBe('env');
    expect(tag.value).toBe('prod');
  });

  it('instanceId getter', () => {
    const tag = InstanceTag.create({ id: 't-2', instanceId: 'inst-42', key: 'team', value: 'backend' });
    expect(tag.instanceId).toBe('inst-42');
  });
});

describe('DatabaseType VO', () => {
  it('isRelational', () => {
    expect(DatabaseTypeHelpers.isRelational(DatabaseTypeEnum.POSTGRESQL)).toBe(true);
    expect(DatabaseTypeHelpers.isRelational(DatabaseTypeEnum.MYSQL)).toBe(true);
    expect(DatabaseTypeHelpers.isRelational(DatabaseTypeEnum.MONGODB)).toBe(false);
    expect(DatabaseTypeHelpers.isRelational(DatabaseTypeEnum.DYNAMODB)).toBe(false);
  });

  it('isDocument', () => {
    expect(DatabaseTypeHelpers.isDocument(DatabaseTypeEnum.MONGODB)).toBe(true);
    expect(DatabaseTypeHelpers.isDocument(DatabaseTypeEnum.MONGODB_ATLAS)).toBe(true);
    expect(DatabaseTypeHelpers.isDocument(DatabaseTypeEnum.POSTGRESQL)).toBe(false);
  });

  it('isAWS', () => {
    expect(DatabaseTypeHelpers.isAWS(DatabaseTypeEnum.RDS_MYSQL)).toBe(true);
    expect(DatabaseTypeHelpers.isAWS(DatabaseTypeEnum.AURORA_MYSQL)).toBe(true);
    expect(DatabaseTypeHelpers.isAWS(DatabaseTypeEnum.DYNAMODB)).toBe(true);
    expect(DatabaseTypeHelpers.isAWS(DatabaseTypeEnum.POSTGRESQL)).toBe(false);
  });

  it('isAgentRequired', () => {
    expect(DatabaseTypeHelpers.isAgentRequired(DatabaseTypeEnum.MONGODB_ATLAS)).toBe(false);
    expect(DatabaseTypeHelpers.isAgentRequired(DatabaseTypeEnum.DYNAMODB)).toBe(false);
    expect(DatabaseTypeHelpers.isAgentRequired(DatabaseTypeEnum.POSTGRESQL)).toBe(true);
  });

  it('defaultPort', () => {
    expect(DatabaseTypeHelpers.defaultPort(DatabaseTypeEnum.POSTGRESQL)).toBe(5432);
    expect(DatabaseTypeHelpers.defaultPort(DatabaseTypeEnum.MYSQL)).toBe(3306);
    expect(DatabaseTypeHelpers.defaultPort(DatabaseTypeEnum.MONGODB)).toBe(27017);
    expect(DatabaseTypeHelpers.defaultPort(DatabaseTypeEnum.CLICKHOUSE)).toBe(8123);
    expect(DatabaseTypeHelpers.defaultPort(DatabaseTypeEnum.MSSQL)).toBe(1433);
  });

  it('metricPrefix', () => {
    expect(DatabaseTypeHelpers.metricPrefix(DatabaseTypeEnum.POSTGRESQL)).toBe('db.postgresql');
    expect(DatabaseTypeHelpers.metricPrefix(DatabaseTypeEnum.MYSQL)).toBe('db.mysql');
    expect(DatabaseTypeHelpers.metricPrefix(DatabaseTypeEnum.DYNAMODB)).toBe('db.dynamodb');
  });
});

describe('CredentialEnvelope VO', () => {
  it('encrypt and decrypt roundtrip', () => {
    const key = Buffer.alloc(32, 'a');
    const envelope = CredentialEnvelope.encrypt('my-secret-password', key);
    expect(envelope.mask()).toBe('***');
    expect(envelope.getValue()).toContain(':');
    const decrypted = envelope.decrypt(key);
    expect(decrypted).toBe('my-secret-password');
  });
});

describe('DatabaseInstanceId VO', () => {
  it('create and accessors', () => {
    const id = DatabaseInstanceId.create('b0000000-0000-0000-0000-000000000001');
    expect(id.value).toBe('b0000000-0000-0000-0000-000000000001');
    expect(id.toString()).toBe('b0000000-0000-0000-0000-000000000001');
  });

  it('equals', () => {
    const a = DatabaseInstanceId.create('b0000000-0000-0000-0000-000000000001');
    const b = DatabaseInstanceId.create('b0000000-0000-0000-0000-000000000001');
    const c = DatabaseInstanceId.create('c0000000-0000-0000-0000-000000000001');
    expect(a.equals(b)).toBe(true);
    expect(a.equals(c)).toBe(false);
  });
});

describe('Inventory DTOs', () => {
  it('response DTOs can be instantiated', () => {
    const { InstanceResponseDto, FleetStatsDto, TestConnectionResultDto, BulkOperationResultDto } = require('../presentation/dto/response.dto');
    const instance = new InstanceResponseDto();
    instance.id = 'i-1';
    instance.name = 'test';
    instance.type = 'postgresql';
    instance.host = 'localhost';
    instance.port = 5432;
    instance.status = 'online';
    instance.provider = 'self-hosted';
    instance.organizationId = ORG_ID;
    instance.errorCount = 0;
    instance.tags = {};
    expect(instance.name).toBe('test');

    const stats = new FleetStatsDto();
    stats.total = 10;
    stats.online = 8;
    expect(stats.total).toBe(10);

    const result = new TestConnectionResultDto();
    result.success = true;
    result.latencyMs = 50;
    expect(result.success).toBe(true);
  });
});

describe('Inventory Handlers Index', () => {
  it('exports CommandHandlers and QueryHandlers arrays', () => {
    const idx = require('../application/handlers/index');
    expect(Array.isArray(idx.CommandHandlers)).toBe(true);
    expect(Array.isArray(idx.QueryHandlers)).toBe(true);
    expect(idx.CommandHandlers.length).toBeGreaterThan(0);
    expect(idx.QueryHandlers.length).toBeGreaterThan(0);
  });
});

describe('Inventory Events Index', () => {
  it('exports all events', () => {
    const events = require('../domain/events/index');
    expect(events.InstanceRegisteredEvent).toBeDefined();
    expect(events.InstanceStatusChangedEvent).toBeDefined();
    expect(events.InstanceDeregisteredEvent).toBeDefined();
    expect(events.ConnectionTestCompletedEvent).toBeDefined();
    expect(events.InstanceConfigUpdatedEvent).toBeDefined();
    expect(events.InstanceMaintenanceStartedEvent).toBeDefined();
    expect(events.InstanceMaintenanceEndedEvent).toBeDefined();
    expect(events.MonitoringRuleTriggeredEvent).toBeDefined();
  });
});

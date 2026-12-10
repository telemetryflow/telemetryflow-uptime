import { DatabaseInstance, RegisterInstanceProps } from '../db-mysql/domain/aggregates/DatabaseInstance';
import { MonitoringRule } from '../db-mysql/domain/entities/MonitoringRule';
import { QueryDigest } from '../db-mysql/domain/entities/QueryDigest';
import { InstanceId } from '../db-mysql/domain/value-objects/InstanceId';
import { DatabaseType } from '../db-mysql/domain/value-objects/DatabaseType';
import { InstanceStatus } from '../db-mysql/domain/value-objects/InstanceStatus';
import { ConnectionConfig } from '../db-mysql/domain/value-objects/ConnectionConfig';
import { RuleOperator } from '../db-mysql/domain/value-objects/RuleOperator';
import { RuleSeverity } from '../db-mysql/domain/value-objects/RuleSeverity';
import {
  InstanceRegisteredEvent,
  InstanceDeregisteredEvent,
  InstanceStatusChangedEvent,
  MonitoringRuleTriggeredEvent,
  ReplicationLagExceededEvent,
  DeadlockDetectedEvent,
} from '../db-mysql/domain/events/index';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const UUID = 'b0000000-0000-0000-0000-000000000002';

describe('MySQL DatabaseInstance Aggregate', () => {
  const baseProps: RegisterInstanceProps = {
    id: UUID,
    name: 'test-mysql',
    type: DatabaseType.MYSQL,
    host: 'localhost',
    port: 3306,
    username: 'root',
    organizationId: ORG_ID,
  };

  it('register creates instance', () => {
    const inst = DatabaseInstance.register(baseProps);
    expect(inst.id.getValue()).toBe(UUID);
    expect(inst.name).toBe('test-mysql');
    expect(inst.type).toBe(DatabaseType.MYSQL);
    expect(inst.status).toBe(InstanceStatus.UNKNOWN);
    expect(inst.displayName).toBe('test-mysql');
    expect(inst.tags).toEqual({});
    expect(inst.collectionIntervalSeconds).toBe(15);
    expect(inst.queryAnalyticsEnabled).toBe(true);
    expect(inst.schemaMonitoringEnabled).toBe(true);
    expect(inst.includeDatabases).toEqual([]);
    expect(inst.excludeDatabases).toEqual([]);
    const events = inst.getDomainEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toBeInstanceOf(InstanceRegisteredEvent);
  });

  it('register with all optional props', () => {
    const inst = DatabaseInstance.register({
      ...baseProps,
      displayName: 'My MySQL',
      tlsEnabled: true,
      databaseName: 'testdb',
      tags: { env: 'prod' },
      collectionIntervalSeconds: 30,
      queryAnalyticsEnabled: false,
      schemaMonitoringEnabled: false,
      includeDatabases: ['db1'],
      excludeDatabases: ['db2'],
      workspaceId: 'ws-1',
    });
    expect(inst.displayName).toBe('My MySQL');
    expect(inst.connectionConfig.tlsEnabled).toBe(true);
    expect(inst.connectionConfig.databaseName).toBe('testdb');
    expect(inst.tags).toEqual({ env: 'prod' });
    expect(inst.collectionIntervalSeconds).toBe(30);
  });

  it('update changes fields', () => {
    const inst = DatabaseInstance.register(baseProps);
    inst.update({ name: 'new-name', username: 'admin', tags: { team: 'backend' } });
    expect(inst.name).toBe('new-name');
    expect(inst.username).toBe('admin');
    expect(inst.tags).toEqual({ team: 'backend' });
  });

  it('update recreates connection config when host/port changes', () => {
    const inst = DatabaseInstance.register(baseProps);
    inst.update({ host: 'newhost', port: 3307 });
    expect(inst.connectionConfig.host).toBe('newhost');
    expect(inst.connectionConfig.port).toBe(3307);
  });

  it('markOnline emits event', () => {
    const inst = DatabaseInstance.register(baseProps);
    inst.clearDomainEvents();
    inst.markOnline('8.0.32', 'MySQL');
    expect(inst.status).toBe(InstanceStatus.ONLINE);
    expect(inst.version).toBe('8.0.32');
    expect(inst.flavor).toBe('MySQL');
    expect(inst.getDomainEvents()).toHaveLength(1);
    expect(inst.getDomainEvents()[0]).toBeInstanceOf(InstanceStatusChangedEvent);
  });

  it('markOnline from online does not emit', () => {
    const inst = DatabaseInstance.register(baseProps);
    inst.markOnline();
    inst.clearDomainEvents();
    inst.markOnline();
    expect(inst.getDomainEvents()).toHaveLength(0);
  });

  it('markOffline emits event', () => {
    const inst = DatabaseInstance.register(baseProps);
    inst.clearDomainEvents();
    inst.markOffline();
    expect(inst.status).toBe(InstanceStatus.OFFLINE);
    expect(inst.getDomainEvents()).toHaveLength(1);
  });

  it('markDegraded emits event', () => {
    const inst = DatabaseInstance.register(baseProps);
    inst.clearDomainEvents();
    inst.markDegraded();
    expect(inst.status).toBe(InstanceStatus.DEGRADED);
    expect(inst.getDomainEvents()).toHaveLength(1);
  });

  it('deregister emits event', () => {
    const inst = DatabaseInstance.register(baseProps);
    inst.clearDomainEvents();
    inst.deregister();
    expect(inst.deletedAt).toBeInstanceOf(Date);
    expect(inst.getDomainEvents()).toHaveLength(1);
    expect(inst.getDomainEvents()[0]).toBeInstanceOf(InstanceDeregisteredEvent);
  });

  it('clearDomainEvents', () => {
    const inst = DatabaseInstance.register(baseProps);
    inst.clearDomainEvents();
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

describe('MySQL MonitoringRule Entity', () => {
  it('create and evaluate', () => {
    const rule = new MonitoringRule({
      id: 'r-1',
      instanceId: 'inst-1',
      metricName: 'cpu',
      operator: RuleOperator.GT,
      threshold: 80,
    });
    expect(rule.enabled).toBe(false);
    expect(rule.durationSeconds).toBe(0);
    expect(rule.notificationChannelIds).toEqual([]);
    expect(rule.evaluate(81)).toBe(true);
    expect(rule.evaluate(80)).toBe(false);
  });

  it('enable/disable', () => {
    const rule = new MonitoringRule({
      id: 'r-1', instanceId: 'i', metricName: 'm',
      operator: RuleOperator.GT, threshold: 10,
    });
    rule.enable();
    expect(rule.enabled).toBe(true);
    rule.disable();
    expect(rule.enabled).toBe(false);
  });

  it('evaluate all operators', () => {
    const make = (op: RuleOperator) =>
      new MonitoringRule({ id: 'r', instanceId: 'i', metricName: 'm', operator: op, threshold: 10 });
    expect(make(RuleOperator.GT).evaluate(11)).toBe(true);
    expect(make(RuleOperator.GTE).evaluate(10)).toBe(true);
    expect(make(RuleOperator.LT).evaluate(9)).toBe(true);
    expect(make(RuleOperator.LTE).evaluate(10)).toBe(true);
    expect(make(RuleOperator.EQ).evaluate(10)).toBe(true);
  });
});

describe('QueryDigest Entity', () => {
  it('can be instantiated', () => {
    const qd = new QueryDigest();
    qd.digest = 'abc123';
    qd.digestText = 'SELECT * FROM users';
    qd.schemaName = 'mydb';
    qd.calls = 100;
    qd.totalTimeUs = 50000;
    qd.avgTimeUs = 500;
    qd.maxTimeUs = 1000;
    qd.rowsSent = 500;
    qd.rowsExamined = 1000;
    qd.rowsAffected = 0;
    qd.tmpDiskTables = 0;
    qd.noIndexUsed = false;
    qd.firstSeen = new Date();
    qd.lastSeen = new Date();
    expect(qd.digest).toBe('abc123');
    expect(qd.calls).toBe(100);
  });
});

describe('MySQL VOs', () => {
  it('InstanceId valid/invalid', () => {
    const id = new InstanceId(UUID);
    expect(id.getValue()).toBe(UUID);
    expect(() => new InstanceId('invalid')).toThrow();
  });

  it('InstanceId equals', () => {
    expect(new InstanceId(UUID).equals(new InstanceId(UUID))).toBe(true);
  });

  it('DatabaseType enum', () => {
    expect(DatabaseType.MYSQL).toBe('mysql');
    expect(DatabaseType.MARIADB).toBe('mariadb');
    expect(DatabaseType.PERCONA).toBe('percona');
  });

  it('InstanceStatus enum', () => {
    expect(InstanceStatus.ONLINE).toBe('online');
    expect(InstanceStatus.OFFLINE).toBe('offline');
    expect(InstanceStatus.DEGRADED).toBe('degraded');
    expect(InstanceStatus.UNKNOWN).toBe('unknown');
  });

  it('ConnectionConfig valid/invalid', () => {
    const config = new ConnectionConfig('host', 3306);
    expect(config.host).toBe('host');
    expect(config.port).toBe(3306);
    expect(() => new ConnectionConfig('', 3306)).toThrow();
    expect(() => new ConnectionConfig('host', 0)).toThrow();
  });

  it('RuleOperator enum', () => {
    expect(RuleOperator.GT).toBe('gt');
    expect(RuleOperator.GTE).toBe('gte');
    expect(RuleOperator.LT).toBe('lt');
    expect(RuleOperator.LTE).toBe('lte');
    expect(RuleOperator.EQ).toBe('eq');
  });

  it('RuleSeverity enum', () => {
    expect(RuleSeverity.INFO).toBe('info');
    expect(RuleSeverity.WARNING).toBe('warning');
    expect(RuleSeverity.CRITICAL).toBe('critical');
  });
});

describe('MySQL Events', () => {
  it('InstanceRegisteredEvent', () => {
    const e = new InstanceRegisteredEvent(UUID, 'test', 'mysql', ORG_ID);
    expect(e.instanceId).toBe(UUID);
    expect(e.type).toBe('mysql');
  });

  it('InstanceDeregisteredEvent', () => {
    const e = new InstanceDeregisteredEvent(UUID, ORG_ID);
    expect(e.instanceId).toBe(UUID);
  });

  it('InstanceStatusChangedEvent', () => {
    const e = new InstanceStatusChangedEvent(UUID, 'unknown', 'online', ORG_ID);
    expect(e.oldStatus).toBe('unknown');
    expect(e.newStatus).toBe('online');
  });

  it('MonitoringRuleTriggeredEvent', () => {
    const e = new MonitoringRuleTriggeredEvent('r-1', UUID, 'cpu', 95, 80, 'critical', ORG_ID);
    expect(e.currentValue).toBe(95);
  });

  it('ReplicationLagExceededEvent', () => {
    const e = new ReplicationLagExceededEvent(UUID, 30, ORG_ID);
    expect(e.lagSeconds).toBe(30);
  });

  it('DeadlockDetectedEvent', () => {
    const e = new DeadlockDetectedEvent(UUID, 5, ORG_ID);
    expect(e.count).toBe(5);
  });
});

describe('MySQL Commands Index', () => {
  it('exports all commands', () => {
    const cmds = require('../application/commands/index');
    expect(cmds.RegisterInstanceCommand).toBeDefined();
    expect(cmds.UpdateInstanceCommand).toBeDefined();
    expect(cmds.DeregisterInstanceCommand).toBeDefined();
    expect(cmds.TestInstanceConnectionCommand).toBeDefined();
    expect(cmds.CreateMonitoringRuleCommand).toBeDefined();
    expect(cmds.UpdateMonitoringRuleCommand).toBeDefined();
    expect(cmds.DeleteMonitoringRuleCommand).toBeDefined();
  });
});

describe('MySQL Repositories Index', () => {
  it('exports module contents', () => {
    const repos = require('../domain/repositories/index');
    expect(repos).toBeDefined();
    expect(typeof repos).toBe('object');
  });
});

describe('MySQL DTOs', () => {
  it('RegisterInstanceRequestDto can be instantiated', () => {
    const { RegisterInstanceRequestDto } = require('../presentation/dto/RegisterInstanceRequest.dto');
    const dto = new RegisterInstanceRequestDto();
    dto.name = 'test';
    dto.type = 'mysql';
    dto.host = 'localhost';
    dto.port = 3306;
    dto.username = 'root';
    dto.password = 'secret';
    expect(dto.name).toBe('test');
  });

  it('CreateMonitoringRuleRequestDto can be instantiated', () => {
    const { CreateMonitoringRuleRequestDto } = require('../presentation/dto/CreateMonitoringRuleRequest.dto');
    const dto = new CreateMonitoringRuleRequestDto();
    dto.metric_name = 'cpu';
    dto.operator = 'gt';
    dto.threshold = 80;
    expect(dto.metric_name).toBe('cpu');
  });
});

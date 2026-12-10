import {
  MssqlInstanceRegisteredEvent,
  MssqlInstanceDeregisteredEvent,
  MssqlInstanceStatusChangedEvent,
  MssqlMonitoringRuleTriggeredEvent,
  MssqlAgHealthChangedEvent,
  MssqlDeadlockDetectedEvent,
  MssqlQueryRegressionEvent,
} from '../db-mssql/domain/events/index';
import { WaitCategory } from '../db-mssql/domain/value-objects/index';
import { MssqlMonitoringRuleEntity, RuleOperator, RuleSeverity } from '../db-mssql/domain/entities/mssql-monitoring-rule.entity';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('MSSQL Events', () => {
  it('MssqlInstanceRegisteredEvent', () => {
    const e = new MssqlInstanceRegisteredEvent('inst-1', ORG_ID, 'localhost', 1433);
    expect(e.instanceId).toBe('inst-1');
    expect(e.host).toBe('localhost');
    expect(e.port).toBe(1433);
  });

  it('MssqlInstanceDeregisteredEvent', () => {
    const e = new MssqlInstanceDeregisteredEvent('inst-1', ORG_ID);
    expect(e.instanceId).toBe('inst-1');
  });

  it('MssqlInstanceStatusChangedEvent', () => {
    const e = new MssqlInstanceStatusChangedEvent('inst-1', ORG_ID, 'online', 'offline');
    expect(e.oldStatus).toBe('online');
    expect(e.newStatus).toBe('offline');
  });

  it('MssqlMonitoringRuleTriggeredEvent', () => {
    const e = new MssqlMonitoringRuleTriggeredEvent('r-1', 'inst-1', 'cpu', 95, 80, 'critical');
    expect(e.currentValue).toBe(95);
    expect(e.threshold).toBe(80);
  });

  it('MssqlAgHealthChangedEvent', () => {
    const e = new MssqlAgHealthChangedEvent('inst-1', 'ag-1', 'HEALTHY', 'NOT_SYNCHRONIZING');
    expect(e.replicaName).toBe('ag-1');
  });

  it('MssqlDeadlockDetectedEvent', () => {
    const ts = new Date();
    const e = new MssqlDeadlockDetectedEvent('inst-1', 3, ts);
    expect(e.count).toBe(3);
    expect(e.timestamp).toBe(ts);
  });

  it('MssqlQueryRegressionEvent', () => {
    const e = new MssqlQueryRegressionEvent('inst-1', 'hash123', 500, 100, 5);
    expect(e.regressionFactor).toBe(5);
  });
});

describe('WaitCategory Enum', () => {
  it('has all categories', () => {
    expect(WaitCategory.CPU).toBe('CPU');
    expect(WaitCategory.IO).toBe('IO');
    expect(WaitCategory.Lock).toBe('Lock');
    expect(WaitCategory.Latch).toBe('Latch');
    expect(WaitCategory.Network).toBe('Network');
    expect(WaitCategory.Memory).toBe('Memory');
    expect(WaitCategory.Parallelism).toBe('Parallelism');
    expect(WaitCategory.AlwaysOn).toBe('AlwaysOn');
  });
});

describe('MssqlMonitoringRuleEntity evaluate', () => {
  it('GT operator', () => {
    const rule = new MssqlMonitoringRuleEntity();
    rule.operator = RuleOperator.GT;
    rule.threshold = 80;
    expect(rule.evaluate(81)).toBe(true);
    expect(rule.evaluate(80)).toBe(false);
  });

  it('GTE operator', () => {
    const rule = new MssqlMonitoringRuleEntity();
    rule.operator = RuleOperator.GTE;
    rule.threshold = 80;
    expect(rule.evaluate(80)).toBe(true);
    expect(rule.evaluate(79)).toBe(false);
  });

  it('LT operator', () => {
    const rule = new MssqlMonitoringRuleEntity();
    rule.operator = RuleOperator.LT;
    rule.threshold = 10;
    expect(rule.evaluate(9)).toBe(true);
    expect(rule.evaluate(10)).toBe(false);
  });

  it('LTE operator', () => {
    const rule = new MssqlMonitoringRuleEntity();
    rule.operator = RuleOperator.LTE;
    rule.threshold = 10;
    expect(rule.evaluate(10)).toBe(true);
    expect(rule.evaluate(11)).toBe(false);
  });

  it('EQ operator', () => {
    const rule = new MssqlMonitoringRuleEntity();
    rule.operator = RuleOperator.EQ;
    rule.threshold = 10;
    expect(rule.evaluate(10)).toBe(true);
    expect(rule.evaluate(11)).toBe(false);
  });
});

describe('MSSQL Entities Index', () => {
  it('exports all entities and enums', () => {
    const entities = require('../domain/entities/index');
    expect(entities.MssqlInstanceEntity).toBeDefined();
    expect(entities.AuthType).toBeDefined();
    expect(entities.InstanceStatus).toBeDefined();
    expect(entities.EngineEdition).toBeDefined();
    expect(entities.MssqlMonitoringRuleEntity).toBeDefined();
    expect(entities.RuleOperator).toBeDefined();
    expect(entities.RuleSeverity).toBeDefined();
  });
});

describe('MSSQL Repositories Index', () => {
  it('exports repository interfaces', () => {
    const repos = require('../domain/repositories/index');
    expect(repos).toBeDefined();
    expect(typeof repos).toBe('object');
  });
});

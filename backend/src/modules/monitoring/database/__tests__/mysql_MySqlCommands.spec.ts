import { CreateMonitoringRuleCommand } from '../db-mysql/application/commands/CreateMonitoringRule.command';
import { TestInstanceConnectionCommand } from '../db-mysql/application/commands/TestInstanceConnection.command';
import { UpdateMonitoringRuleCommand } from '../db-mysql/application/commands/UpdateMonitoringRule.command';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('CreateMonitoringRuleCommand', () => {
  it('should set all properties', () => {
    const cmd = new CreateMonitoringRuleCommand(
      'inst-1', 'cpu_usage', 'gt', 90, 300, 'critical', true, ['ch-1', 'ch-2'], SEED_ORG_ID,
    );
    expect(cmd.instanceId).toBe('inst-1');
    expect(cmd.metricName).toBe('cpu_usage');
    expect(cmd.operator).toBe('gt');
    expect(cmd.threshold).toBe(90);
    expect(cmd.durationSeconds).toBe(300);
    expect(cmd.severity).toBe('critical');
    expect(cmd.enabled).toBe(true);
    expect(cmd.notificationChannelIds).toEqual(['ch-1', 'ch-2']);
    expect(cmd.organizationId).toBe(SEED_ORG_ID);
  });
});

describe('TestInstanceConnectionCommand', () => {
  it('should set all properties', () => {
    const cmd = new TestInstanceConnectionCommand('inst-1', SEED_ORG_ID);
    expect(cmd.instanceId).toBe('inst-1');
    expect(cmd.organizationId).toBe(SEED_ORG_ID);
  });
});

describe('UpdateMonitoringRuleCommand', () => {
  it('should set all properties', () => {
    const cmd = new UpdateMonitoringRuleCommand(
      'r-1', 'cpu', 'gte', 95, 600, 'warning', false, ['ch-3'],
    );
    expect(cmd.ruleId).toBe('r-1');
    expect(cmd.metricName).toBe('cpu');
    expect(cmd.operator).toBe('gte');
    expect(cmd.threshold).toBe(95);
    expect(cmd.durationSeconds).toBe(600);
    expect(cmd.severity).toBe('warning');
    expect(cmd.enabled).toBe(false);
    expect(cmd.notificationChannelIds).toEqual(['ch-3']);
  });

  it('should work with only required fields', () => {
    const cmd = new UpdateMonitoringRuleCommand('r-1');
    expect(cmd.ruleId).toBe('r-1');
    expect(cmd.metricName).toBeUndefined();
    expect(cmd.threshold).toBeUndefined();
  });
});

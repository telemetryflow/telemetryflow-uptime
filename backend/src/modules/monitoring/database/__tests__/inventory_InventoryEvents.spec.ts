import { InstanceStatusChangedEvent } from '../db-inventory/domain/events/InstanceStatusChanged.event';
import { MonitoringRuleTriggeredEvent } from '../db-inventory/domain/events/MonitoringRuleTriggered.event';
import { InstanceMaintenanceEndedEvent } from '../db-inventory/domain/events/InstanceMaintenanceEnded.event';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('Inventory InstanceStatusChangedEvent', () => {
  it('should set all properties without reason', () => {
    const event = new InstanceStatusChangedEvent('inst-1', 'postgresql', 'online', 'offline');
    expect(event.instanceId).toBe('inst-1');
    expect(event.type).toBe('postgresql');
    expect(event.oldStatus).toBe('online');
    expect(event.newStatus).toBe('offline');
    expect(event.reason).toBeUndefined();
  });

  it('should set reason when provided', () => {
    const event = new InstanceStatusChangedEvent('inst-1', 'mysql', 'online', 'degraded', 'High CPU');
    expect(event.reason).toBe('High CPU');
  });
});

describe('MonitoringRuleTriggeredEvent', () => {
  it('should set all properties', () => {
    const event = new MonitoringRuleTriggeredEvent('r1', 'inst-1', 'cpu_usage', 95.5, 90, 'critical');
    expect(event.ruleId).toBe('r1');
    expect(event.instanceId).toBe('inst-1');
    expect(event.metricName).toBe('cpu_usage');
    expect(event.currentValue).toBe(95.5);
    expect(event.threshold).toBe(90);
    expect(event.severity).toBe('critical');
  });
});

describe('InstanceMaintenanceEndedEvent', () => {
  it('should set properties with manual reason', () => {
    const event = new InstanceMaintenanceEndedEvent('inst-1', 'manual');
    expect(event.instanceId).toBe('inst-1');
    expect(event.reason).toBe('manual');
  });

  it('should set properties with expired reason', () => {
    const event = new InstanceMaintenanceEndedEvent('inst-2', 'expired');
    expect(event.instanceId).toBe('inst-2');
    expect(event.reason).toBe('expired');
  });
});

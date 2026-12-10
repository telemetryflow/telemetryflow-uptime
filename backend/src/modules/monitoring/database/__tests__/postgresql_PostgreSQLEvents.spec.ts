import { InstanceUnhealthyEvent } from '../db-postgresql/domain/events/InstanceUnhealthy.event';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

describe('InstanceUnhealthyEvent', () => {
  it('should set all properties without reason', () => {
    const event = new InstanceUnhealthyEvent('inst-1', SEED_ORG_ID, 'degraded');
    expect(event.instanceId).toBe('inst-1');
    expect(event.organizationId).toBe(SEED_ORG_ID);
    expect(event.status).toBe('degraded');
    expect(event.reason).toBeUndefined();
    expect(event.occurredAt).toBeInstanceOf(Date);
  });

  it('should set reason when provided', () => {
    const event = new InstanceUnhealthyEvent('inst-1', SEED_ORG_ID, 'unreachable', 'Connection refused');
    expect(event.reason).toBe('Connection refused');
  });
});

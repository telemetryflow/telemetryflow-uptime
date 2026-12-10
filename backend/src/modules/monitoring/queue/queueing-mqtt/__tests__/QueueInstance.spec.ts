import { QueueInstance } from '../domain/aggregates/QueueInstance';
import { InstanceId } from '../domain/value-objects/InstanceId';

const ORG_ID = 'ffffffff-0000-0000-0000-000000000001';
const baseConfig = { host: 'mqtt.local', port: 1883 };

describe('InstanceId (queueing-mqtt)', () => {
  it('generates a valid UUID', () => {
    expect(InstanceId.generate().toString()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('round-trips correctly', () => {
    const raw = 'ffffeeee-0000-4000-8000-000000000001';
    expect(InstanceId.fromString(raw).toString()).toBe(raw);
  });
});

describe('QueueInstance.register() (mqtt)', () => {
  it('creates with unknown status', () => {
    const inst = QueueInstance.register({ name: 'mqtt-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.status).toBe('unknown');
  });

  it('sets type to mqtt', () => {
    const inst = QueueInstance.register({ name: 'mqtt-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.type).toBe('mqtt');
  });

  it('raises QueueMqttInstanceRegistered event', () => {
    const inst = QueueInstance.register({ name: 'mqtt-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('QueueMqttInstanceRegistered');
    expect(events[0].host).toBe('mqtt.local');
    expect(events[0].port).toBe(1883);
  });

  it('stores metadata', () => {
    const inst = QueueInstance.register({
      name: 'mqtt-1',
      connectionConfig: baseConfig,
      organizationId: ORG_ID,
      metadata: { protocolVersion: '5', websocketPort: 9001 },
    });
    expect(inst.metadata?.protocolVersion).toBe('5');
  });
});

describe('QueueInstance.reconstitute() (mqtt)', () => {
  it('restores without raising events', () => {
    const inst = QueueInstance.reconstitute({
      id: 'ffffeeee-0000-4000-8000-000000000002',
      name: 'mqtt-primary',
      type: 'mqtt',
      host: 'mqtt.local',
      port: 1883,
      status: 'unreachable',
      connectionConfig: baseConfig,
      organizationId: ORG_ID,
    });
    expect(inst.getDomainEvents()).toHaveLength(0);
    expect(inst.status).toBe('unreachable');
  });
});

describe('QueueInstance.updateStatus() (mqtt)', () => {
  it('raises QueueMqttInstanceStatusChanged on transition', () => {
    const inst = QueueInstance.register({ name: 'mqtt', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('healthy');
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('QueueMqttInstanceStatusChanged');
    expect(events[0].previousStatus).toBe('unknown');
    expect(events[0].newStatus).toBe('healthy');
  });

  it('is no-op when status unchanged', () => {
    const inst = QueueInstance.register({ name: 'mqtt', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('unknown');
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

describe('QueueInstance.deregister() (mqtt)', () => {
  it('raises QueueMqttInstanceDeregistered', () => {
    const inst = QueueInstance.register({ name: 'mqtt', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.deregister();
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('QueueMqttInstanceDeregistered');
    expect(inst.isDeregistered()).toBe(true);
    expect(inst.deletedAt).toBeDefined();
  });
});

describe('QueueInstance.updateConfig() (mqtt)', () => {
  it('updates connection host and port', () => {
    const inst = QueueInstance.register({ name: 'mqtt', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateConfig({ connectionConfig: { host: 'mqtt2.local', port: 8883 } });
    expect(inst.host).toBe('mqtt2.local');
    expect(inst.port).toBe(8883);
  });
});

describe('QueueInstance query helpers (mqtt)', () => {
  it('isHealthy is true after healthy transition', () => {
    const inst = QueueInstance.register({ name: 'mqtt', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateStatus('healthy');
    expect(inst.isHealthy()).toBe(true);
  });

  it('isStale returns true beyond threshold', () => {
    const inst = QueueInstance.register({ name: 'mqtt', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateLastSeen(new Date(Date.now() - 90_000));
    expect(inst.isStale(60_000)).toBe(true);
  });

  it('isStale returns false within threshold', () => {
    const inst = QueueInstance.register({ name: 'mqtt', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateLastSeen(new Date(Date.now() - 10_000));
    expect(inst.isStale(60_000)).toBe(false);
  });

  it('isStale returns true when no lastSeenAt', () => {
    const inst = QueueInstance.register({ name: 'mqtt', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.isStale(1000)).toBe(true);
  });
});

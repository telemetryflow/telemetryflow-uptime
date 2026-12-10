import { QueueInstance } from '../domain/aggregates/QueueInstance';
import { InstanceId } from '../domain/value-objects/InstanceId';

const ORG_ID = 'dddddddd-0000-0000-0000-000000000001';
const baseConfig = { host: 'kafka.local', port: 9092 };

describe('InstanceId (queueing-kafka)', () => {
  it('generates a valid UUID', () => {
    expect(InstanceId.generate().toString()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('round-trips a known UUID string', () => {
    const raw = 'ddddeeee-0000-4000-8000-000000000001';
    expect(InstanceId.fromString(raw).toString()).toBe(raw);
  });

  it('two generated IDs are unique', () => {
    expect(InstanceId.generate().toString()).not.toBe(InstanceId.generate().toString());
  });
});

describe('QueueInstance.register() (kafka)', () => {
  it('creates with unknown status', () => {
    const inst = QueueInstance.register({ name: 'kafka-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.status).toBe('unknown');
  });

  it('sets type to kafka', () => {
    const inst = QueueInstance.register({ name: 'kafka-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.type).toBe('kafka');
  });

  it('raises QueueKafkaInstanceRegistered event', () => {
    const inst = QueueInstance.register({ name: 'kafka-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    const events = inst.getDomainEvents() as any[];
    expect(events).toHaveLength(1);
    expect(events[0].eventName).toBe('QueueKafkaInstanceRegistered');
    expect(events[0].name).toBe('kafka-1');
    expect(events[0].host).toBe('kafka.local');
  });

  it('sets host and port from connectionConfig', () => {
    const inst = QueueInstance.register({ name: 'kafka-1', connectionConfig: { host: 'broker.local', port: 9093 }, organizationId: ORG_ID });
    expect(inst.host).toBe('broker.local');
    expect(inst.port).toBe(9093);
  });

  it('stores optional fields', () => {
    const inst = QueueInstance.register({
      name: 'kafka-1',
      connectionConfig: baseConfig,
      organizationId: ORG_ID,
      workspaceId: 'ws-1',
      tenantId: 'tenant-1',
      metadata: { env: 'prod' },
    });
    expect(inst.workspaceId).toBe('ws-1');
    expect(inst.tenantId).toBe('tenant-1');
    expect(inst.metadata?.env).toBe('prod');
  });
});

describe('QueueInstance.reconstitute() (kafka)', () => {
  it('restores from persistence without events', () => {
    const inst = QueueInstance.reconstitute({
      id: 'ddddeeee-0000-4000-8000-000000000002',
      name: 'kafka-primary',
      type: 'kafka',
      host: 'kafka.local',
      port: 9092,
      status: 'healthy',
      connectionConfig: baseConfig,
      organizationId: ORG_ID,
    });
    expect(inst.getDomainEvents()).toHaveLength(0);
    expect(inst.status).toBe('healthy');
    expect(inst.name).toBe('kafka-primary');
  });
});

describe('QueueInstance.updateStatus() (kafka)', () => {
  it('changes status and raises QueueKafkaInstanceStatusChanged', () => {
    const inst = QueueInstance.register({ name: 'k1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('healthy');
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('QueueKafkaInstanceStatusChanged');
    expect(events[0].previousStatus).toBe('unknown');
    expect(events[0].newStatus).toBe('healthy');
  });

  it('is no-op when status unchanged', () => {
    const inst = QueueInstance.register({ name: 'k1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('unknown');
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

describe('QueueInstance.updateConfig() (kafka)', () => {
  it('updates name', () => {
    const inst = QueueInstance.register({ name: 'k1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateConfig({ name: 'kafka-renamed' });
    expect(inst.name).toBe('kafka-renamed');
  });

  it('updates connection config', () => {
    const inst = QueueInstance.register({ name: 'k1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateConfig({ connectionConfig: { host: 'broker2.local', port: 9094 } });
    expect(inst.host).toBe('broker2.local');
    expect(inst.port).toBe(9094);
  });
});

describe('QueueInstance.updateLastSeen() (kafka)', () => {
  it('sets lastSeenAt', () => {
    const inst = QueueInstance.register({ name: 'k1', connectionConfig: baseConfig, organizationId: ORG_ID });
    const ts = new Date('2026-01-01T10:00:00Z');
    inst.updateLastSeen(ts);
    expect(inst.lastSeenAt).toBe(ts);
  });

  it('defaults to now when no timestamp', () => {
    const inst = QueueInstance.register({ name: 'k1', connectionConfig: baseConfig, organizationId: ORG_ID });
    const before = Date.now();
    inst.updateLastSeen();
    expect(inst.lastSeenAt!.getTime()).toBeGreaterThanOrEqual(before);
  });
});

describe('QueueInstance.deregister() (kafka)', () => {
  it('raises QueueKafkaInstanceDeregistered and sets deletedAt', () => {
    const inst = QueueInstance.register({ name: 'k1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.deregister();
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('QueueKafkaInstanceDeregistered');
    expect(inst.isDeregistered()).toBe(true);
    expect(inst.deletedAt).toBeDefined();
  });
});

describe('QueueInstance query helpers (kafka)', () => {
  it('isHealthy returns true for healthy', () => {
    const inst = QueueInstance.register({ name: 'k1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateStatus('healthy');
    expect(inst.isHealthy()).toBe(true);
  });

  it('isHealthy returns false otherwise', () => {
    const inst = QueueInstance.register({ name: 'k1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.isHealthy()).toBe(false);
  });

  it('isStale returns true when beyond threshold', () => {
    const inst = QueueInstance.register({ name: 'k1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateLastSeen(new Date(Date.now() - 120_000));
    expect(inst.isStale(60_000)).toBe(true);
  });

  it('isStale returns false when within threshold', () => {
    const inst = QueueInstance.register({ name: 'k1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateLastSeen(new Date(Date.now() - 5_000));
    expect(inst.isStale(60_000)).toBe(false);
  });

  it('isStale returns true when lastSeenAt undefined', () => {
    const inst = QueueInstance.register({ name: 'k1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.isStale(60_000)).toBe(true);
  });
});

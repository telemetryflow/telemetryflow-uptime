import { QueueInstance } from '../domain/aggregates/QueueInstance';
import { InstanceId } from '../domain/value-objects/InstanceId';

const ORG_ID = 'ffffffff-0000-0000-0000-000000000001';
const baseConfig = { host: 'rabbitmq.local', port: 5672 };

describe('InstanceId (queueing-rabbitmq)', () => {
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

describe('QueueInstance.register() (rabbitmq)', () => {
  it('creates with unknown status', () => {
    const inst = QueueInstance.register({ name: 'rmq-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.status).toBe('unknown');
  });

  it('sets type to rabbitmq', () => {
    const inst = QueueInstance.register({ name: 'rmq-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.type).toBe('rabbitmq');
  });

  it('raises QueueRabbitmqInstanceRegistered event', () => {
    const inst = QueueInstance.register({ name: 'rmq-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('QueueRabbitmqInstanceRegistered');
    expect(events[0].host).toBe('rabbitmq.local');
    expect(events[0].port).toBe(5672);
  });

  it('stores metadata', () => {
    const inst = QueueInstance.register({
      name: 'rmq-1',
      connectionConfig: baseConfig,
      organizationId: ORG_ID,
      metadata: { vhost: '/', managementPort: 15672 },
    });
    expect(inst.metadata?.vhost).toBe('/');
  });
});

describe('QueueInstance.reconstitute() (rabbitmq)', () => {
  it('restores without raising events', () => {
    const inst = QueueInstance.reconstitute({
      id: 'ffffeeee-0000-4000-8000-000000000002',
      name: 'rmq-primary',
      type: 'rabbitmq',
      host: 'rabbitmq.local',
      port: 5672,
      status: 'unreachable',
      connectionConfig: baseConfig,
      organizationId: ORG_ID,
    });
    expect(inst.getDomainEvents()).toHaveLength(0);
    expect(inst.status).toBe('unreachable');
  });
});

describe('QueueInstance.updateStatus() (rabbitmq)', () => {
  it('raises QueueRabbitmqInstanceStatusChanged on transition', () => {
    const inst = QueueInstance.register({ name: 'rmq', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('healthy');
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('QueueRabbitmqInstanceStatusChanged');
    expect(events[0].previousStatus).toBe('unknown');
    expect(events[0].newStatus).toBe('healthy');
  });

  it('is no-op when status unchanged', () => {
    const inst = QueueInstance.register({ name: 'rmq', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('unknown');
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

describe('QueueInstance.deregister() (rabbitmq)', () => {
  it('raises QueueRabbitmqInstanceDeregistered', () => {
    const inst = QueueInstance.register({ name: 'rmq', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.deregister();
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('QueueRabbitmqInstanceDeregistered');
    expect(inst.isDeregistered()).toBe(true);
    expect(inst.deletedAt).toBeDefined();
  });
});

describe('QueueInstance.updateConfig() (rabbitmq)', () => {
  it('updates connection host and port', () => {
    const inst = QueueInstance.register({ name: 'rmq', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateConfig({ connectionConfig: { host: 'rmq2.local', port: 5673 } });
    expect(inst.host).toBe('rmq2.local');
    expect(inst.port).toBe(5673);
  });
});

describe('QueueInstance query helpers (rabbitmq)', () => {
  it('isHealthy is true after healthy transition', () => {
    const inst = QueueInstance.register({ name: 'rmq', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateStatus('healthy');
    expect(inst.isHealthy()).toBe(true);
  });

  it('isStale returns true beyond threshold', () => {
    const inst = QueueInstance.register({ name: 'rmq', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateLastSeen(new Date(Date.now() - 90_000));
    expect(inst.isStale(60_000)).toBe(true);
  });

  it('isStale returns false within threshold', () => {
    const inst = QueueInstance.register({ name: 'rmq', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateLastSeen(new Date(Date.now() - 10_000));
    expect(inst.isStale(60_000)).toBe(false);
  });

  it('isStale returns true when no lastSeenAt', () => {
    const inst = QueueInstance.register({ name: 'rmq', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.isStale(1000)).toBe(true);
  });
});

import { QueueInstance } from '../domain/aggregates/QueueInstance';
import { InstanceId } from '../domain/value-objects/InstanceId';

const ORG_ID = 'eeeeeeee-0000-0000-0000-000000000001';
const baseConfig = { host: 'confluent.local', port: 9092 };

describe('InstanceId (queueing-confluent-kafka)', () => {
  it('generates a valid UUID', () => {
    expect(InstanceId.generate().toString()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('round-trips correctly', () => {
    const raw = 'eeeeffff-0000-4000-8000-000000000001';
    expect(InstanceId.fromString(raw).toString()).toBe(raw);
  });
});

describe('QueueInstance.register() (confluent-kafka)', () => {
  it('creates with unknown status', () => {
    const inst = QueueInstance.register({ name: 'confluent-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.status).toBe('unknown');
  });

  it('sets type to confluent-kafka', () => {
    const inst = QueueInstance.register({ name: 'confluent-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.type).toBe('confluent-kafka');
  });

  it('raises QueueConfluentKafkaInstanceRegistered event', () => {
    const inst = QueueInstance.register({ name: 'confluent-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('QueueConfluentKafkaInstanceRegistered');
  });
});

describe('QueueInstance.reconstitute() (confluent-kafka)', () => {
  it('restores without raising events', () => {
    const inst = QueueInstance.reconstitute({
      id: 'eeeeffff-0000-4000-8000-000000000002',
      name: 'confluent-primary',
      type: 'confluent-kafka',
      host: 'confluent.local',
      port: 9092,
      status: 'healthy',
      connectionConfig: baseConfig,
      organizationId: ORG_ID,
    });
    expect(inst.getDomainEvents()).toHaveLength(0);
    expect(inst.status).toBe('healthy');
  });
});

describe('QueueInstance.updateStatus() (confluent-kafka)', () => {
  it('raises QueueConfluentKafkaInstanceStatusChanged on transition', () => {
    const inst = QueueInstance.register({ name: 'c1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('degraded');
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('QueueConfluentKafkaInstanceStatusChanged');
  });

  it('is no-op when status unchanged', () => {
    const inst = QueueInstance.register({ name: 'c1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('unknown');
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

describe('QueueInstance.deregister() (confluent-kafka)', () => {
  it('raises QueueConfluentKafkaInstanceDeregistered', () => {
    const inst = QueueInstance.register({ name: 'c1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.deregister();
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('QueueConfluentKafkaInstanceDeregistered');
    expect(inst.isDeregistered()).toBe(true);
  });
});

describe('QueueInstance query helpers (confluent-kafka)', () => {
  it('isHealthy returns true for healthy', () => {
    const inst = QueueInstance.register({ name: 'c1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateStatus('healthy');
    expect(inst.isHealthy()).toBe(true);
  });

  it('isStale without lastSeenAt is true', () => {
    const inst = QueueInstance.register({ name: 'c1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.isStale(30_000)).toBe(true);
  });
});

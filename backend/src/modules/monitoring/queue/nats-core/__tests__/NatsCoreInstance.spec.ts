import { NatsCoreInstance } from '../domain/aggregates/NatsCoreInstance';
import { InstanceId } from '../domain/value-objects/InstanceId';

const BASE_CONFIG = {
  host: 'nats-1.local',
  port: 4222,
  monitorPort: 8222,
  clusterSize: 1,
  jetstreamEnabled: false,
};

const ORG_ID = 'aaaaaaaa-0000-0000-0000-000000000001';

describe('InstanceId', () => {
  it('generates a valid UUID', () => {
    const id = InstanceId.generate();
    expect(id.toString()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it('accepts a valid UUID string', () => {
    const raw = 'a1010000-0001-0000-0000-000000000001';
    const id = InstanceId.fromString(raw);
    expect(id.toString()).toBe(raw);
  });

  it('throws on invalid UUID', () => {
    expect(() => InstanceId.fromString('not-a-uuid')).toThrow('Invalid InstanceId');
  });

  it('equals returns true for same value', () => {
    const raw = 'a1010000-0001-0000-0000-000000000001';
    expect(InstanceId.fromString(raw).equals(InstanceId.fromString(raw))).toBe(true);
  });

  it('equals returns false for different values', () => {
    const a = InstanceId.generate();
    const b = InstanceId.generate();
    expect(a.equals(b)).toBe(false);
  });
});

describe('NatsCoreInstance.register()', () => {
  it('creates instance with unknown status', () => {
    const instance = NatsCoreInstance.register({
      name: 'tfo-nats',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });

    expect(instance.status).toBe('unknown');
    expect(instance.type).toBe('nats-core');
    expect(instance.name).toBe('tfo-nats');
    expect(instance.host).toBe('nats-1.local');
    expect(instance.port).toBe(4222);
    expect(instance.organizationId).toBe(ORG_ID);
  });

  it('raises NatsCoreInstanceRegistered domain event', () => {
    const instance = NatsCoreInstance.register({
      name: 'tfo-nats',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });

    const events = instance.getDomainEvents() as any[];
    expect(events).toHaveLength(1);
    expect(events[0].eventName).toBe('NatsCoreInstanceRegistered');
    expect(events[0].organizationId).toBe(ORG_ID);
  });

  it('clearDomainEvents empties the list', () => {
    const instance = NatsCoreInstance.register({
      name: 'tfo-nats',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.clearDomainEvents();
    expect(instance.getDomainEvents()).toHaveLength(0);
  });
});

describe('NatsCoreInstance.reconstitute()', () => {
  it('restores all properties without raising events', () => {
    const now = new Date('2026-01-01T00:00:00Z');
    const instance = NatsCoreInstance.reconstitute({
      id: 'a1010000-0001-0000-0000-000000000001',
      name: 'tfo-nats',
      type: 'nats-core',
      host: 'nats-1.local',
      port: 4222,
      status: 'healthy',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
      createdAt: now,
      updatedAt: now,
    });

    expect(instance.status).toBe('healthy');
    expect(instance.id.toString()).toBe('a1010000-0001-0000-0000-000000000001');
    expect(instance.getDomainEvents()).toHaveLength(0);
  });
});

describe('NatsCoreInstance.updateStatus()', () => {
  it('updates status and raises StatusChanged event', () => {
    const instance = NatsCoreInstance.register({
      name: 'tfo-nats',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.clearDomainEvents();

    instance.updateStatus('healthy');

    expect(instance.status).toBe('healthy');
    const events = instance.getDomainEvents() as any[];
    expect(events).toHaveLength(1);
    expect(events[0].eventName).toBe('NatsCoreInstanceStatusChanged');
    expect(events[0].previousStatus).toBe('unknown');
    expect(events[0].newStatus).toBe('healthy');
  });

  it('is a no-op when status does not change', () => {
    const instance = NatsCoreInstance.register({
      name: 'tfo-nats',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.clearDomainEvents();

    instance.updateStatus('unknown');

    expect(instance.getDomainEvents()).toHaveLength(0);
  });
});

describe('NatsCoreInstance.updateConfig()', () => {
  it('updates name', () => {
    const instance = NatsCoreInstance.register({
      name: 'tfo-nats',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.updateConfig({ name: 'renamed' });
    expect(instance.name).toBe('renamed');
  });

  it('updates connectionConfig and syncs host/port', () => {
    const instance = NatsCoreInstance.register({
      name: 'tfo-nats',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.updateConfig({
      connectionConfig: { host: 'nats-2.local', port: 4333 },
    });
    expect(instance.host).toBe('nats-2.local');
    expect(instance.port).toBe(4333);
  });
});

describe('NatsCoreInstance.updateLastSeen()', () => {
  it('sets lastSeenAt to now when no timestamp provided', () => {
    const before = Date.now();
    const instance = NatsCoreInstance.register({
      name: 'tfo-nats',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.updateLastSeen();
    expect(instance.lastSeenAt).toBeDefined();
    expect(instance.lastSeenAt!.getTime()).toBeGreaterThanOrEqual(before);
  });

  it('uses provided timestamp', () => {
    const ts = new Date('2026-01-01T00:00:00Z');
    const instance = NatsCoreInstance.register({
      name: 'tfo-nats',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.updateLastSeen(ts);
    expect(instance.lastSeenAt).toEqual(ts);
  });
});

describe('NatsCoreInstance.deregister()', () => {
  it('soft-deletes and raises Deregistered event', () => {
    const before = Date.now();
    const instance = NatsCoreInstance.register({
      name: 'tfo-nats',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.clearDomainEvents();
    instance.deregister();

    expect(instance.deletedAt).toBeDefined();
    expect(instance.deletedAt!.getTime()).toBeGreaterThanOrEqual(before);
    const events = instance.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('NatsCoreInstanceDeregistered');
  });
});

describe('NatsCoreInstance query helpers', () => {
  it('isHealthy returns true for healthy status', () => {
    const instance = NatsCoreInstance.reconstitute({
      id: InstanceId.generate().toString(),
      name: 'n',
      type: 'nats-core',
      host: 'h',
      port: 4222,
      status: 'healthy',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    expect(instance.isHealthy()).toBe(true);
  });

  it('isHealthy returns false for non-healthy status', () => {
    const instance = NatsCoreInstance.register({
      name: 'n',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    expect(instance.isHealthy()).toBe(false);
  });

  it('isStale returns true when lastSeenAt is older than threshold', () => {
    const instance = NatsCoreInstance.register({
      name: 'n',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.updateLastSeen(new Date(Date.now() - 120_000));
    expect(instance.isStale(60_000)).toBe(true);
  });

  it('isStale returns true when lastSeenAt is not set', () => {
    const instance = NatsCoreInstance.register({
      name: 'n',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    expect(instance.isStale(60_000)).toBe(true);
  });

  it('isDeregistered returns false before deregister', () => {
    const instance = NatsCoreInstance.register({
      name: 'n',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    expect(instance.isDeregistered()).toBe(false);
  });

  it('isDeregistered returns true after deregister', () => {
    const instance = NatsCoreInstance.register({
      name: 'n',
      connectionConfig: BASE_CONFIG,
      organizationId: ORG_ID,
    });
    instance.deregister();
    expect(instance.isDeregistered()).toBe(true);
  });
});

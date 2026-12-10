import { CacheInstance } from '../domain/aggregates/CacheInstance';
import { InstanceId } from '../domain/value-objects/InstanceId';

const ORG_ID = 'aaaaaaaa-0000-0000-0000-000000000001';

const baseConfig = {
  host: 'redis.local',
  port: 6379,
  password: 'secret',
};

describe('InstanceId', () => {
  it('generates a valid UUID', () => {
    const id = InstanceId.generate();
    expect(id.toString()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('round-trips a known UUID string', () => {
    const raw = '12345678-0000-4000-8000-000000000001';
    expect(InstanceId.fromString(raw).toString()).toBe(raw);
  });

  it('two generated IDs are unique', () => {
    expect(InstanceId.generate().toString()).not.toBe(InstanceId.generate().toString());
  });
});

describe('CacheInstance.register()', () => {
  it('creates instance with unknown status', () => {
    const inst = CacheInstance.register({ name: 'redis-primary', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.status).toBe('unknown');
  });

  it('sets name, host, port from params', () => {
    const inst = CacheInstance.register({ name: 'redis-primary', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.name).toBe('redis-primary');
    expect(inst.host).toBe('redis.local');
    expect(inst.port).toBe(6379);
  });

  it('sets organizationId correctly', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.organizationId).toBe(ORG_ID);
  });

  it('sets type to redis', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.type).toBe('redis');
  });

  it('raises CacheRedisInstanceRegistered event', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    const events = inst.getDomainEvents() as any[];
    expect(events).toHaveLength(1);
    expect(events[0].eventName).toBe('CacheRedisInstanceRegistered');
    expect(events[0].name).toBe('r1');
  });

  it('stores optional workspaceId and tenantId', () => {
    const inst = CacheInstance.register({
      name: 'r1',
      connectionConfig: baseConfig,
      organizationId: ORG_ID,
      workspaceId: 'ws-1',
      tenantId: 'tenant-1',
    });
    expect(inst.workspaceId).toBe('ws-1');
    expect(inst.tenantId).toBe('tenant-1');
  });
});

describe('CacheInstance.reconstitute()', () => {
  it('restores from persistence without raising events', () => {
    const inst = CacheInstance.reconstitute({
      id: '12345678-0000-4000-8000-000000000001',
      name: 'redis-primary',
      type: 'redis',
      host: 'redis.local',
      port: 6379,
      status: 'healthy',
      connectionConfig: baseConfig,
      organizationId: ORG_ID,
    });
    expect(inst.getDomainEvents()).toHaveLength(0);
    expect(inst.status).toBe('healthy');
  });
});

describe('CacheInstance.updateStatus()', () => {
  it('changes status and raises event', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();

    inst.updateStatus('healthy');

    expect(inst.status).toBe('healthy');
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('CacheRedisInstanceStatusChanged');
    expect(events[0].previousStatus).toBe('unknown');
    expect(events[0].newStatus).toBe('healthy');
  });

  it('is a no-op when status does not change', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('unknown');
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

describe('CacheInstance.updateConfig()', () => {
  it('updates name', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateConfig({ name: 'redis-renamed' });
    expect(inst.name).toBe('redis-renamed');
  });

  it('updates connection config and host/port', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateConfig({ connectionConfig: { host: 'redis2.local', port: 6380 } });
    expect(inst.host).toBe('redis2.local');
    expect(inst.port).toBe(6380);
  });
});

describe('CacheInstance.updateLastSeen()', () => {
  it('sets lastSeenAt to provided timestamp', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    const ts = new Date('2026-01-01T10:00:00Z');
    inst.updateLastSeen(ts);
    expect(inst.lastSeenAt).toBe(ts);
  });

  it('defaults to now when no timestamp provided', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    const before = Date.now();
    inst.updateLastSeen();
    expect(inst.lastSeenAt!.getTime()).toBeGreaterThanOrEqual(before);
  });
});

describe('CacheInstance.deregister()', () => {
  it('sets deletedAt and raises CacheRedisInstanceDeregistered', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();

    inst.deregister();

    expect(inst.deletedAt).toBeDefined();
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('CacheRedisInstanceDeregistered');
  });

  it('isDeregistered returns true after deregister()', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.deregister();
    expect(inst.isDeregistered()).toBe(true);
  });
});

describe('CacheInstance query helpers', () => {
  it('isHealthy returns true when healthy', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateStatus('healthy');
    expect(inst.isHealthy()).toBe(true);
  });

  it('isHealthy returns false for non-healthy status', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.isHealthy()).toBe(false);
  });

  it('isStale returns true when lastSeenAt is beyond threshold', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateLastSeen(new Date(Date.now() - 60_000));
    expect(inst.isStale(30_000)).toBe(true);
  });

  it('isStale returns false when within threshold', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateLastSeen(new Date(Date.now() - 10_000));
    expect(inst.isStale(30_000)).toBe(false);
  });

  it('isStale returns true when lastSeenAt is undefined', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.isStale(30_000)).toBe(true);
  });
});

describe('CacheInstance.clearDomainEvents()', () => {
  it('empties the events list', () => {
    const inst = CacheInstance.register({ name: 'r1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.getDomainEvents()).toHaveLength(1);
    inst.clearDomainEvents();
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

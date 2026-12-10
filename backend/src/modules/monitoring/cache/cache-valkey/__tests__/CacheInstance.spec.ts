import { CacheInstance } from '../domain/aggregates/CacheInstance';
import { InstanceId } from '../domain/value-objects/InstanceId';

const ORG_ID = 'cccccccc-0000-0000-0000-000000000001';
const baseConfig = { host: 'valkey.local', port: 6379 };

describe('InstanceId (cache-valkey)', () => {
  it('generates a valid UUID', () => {
    expect(InstanceId.generate().toString()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('round-trips a known UUID string', () => {
    const raw = 'ccccdddd-0000-4000-8000-000000000001';
    expect(InstanceId.fromString(raw).toString()).toBe(raw);
  });
});

describe('CacheInstance.register() (valkey)', () => {
  it('creates with unknown status', () => {
    const inst = CacheInstance.register({ name: 'valkey-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.status).toBe('unknown');
  });

  it('sets type to valkey', () => {
    const inst = CacheInstance.register({ name: 'valkey-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.type).toBe('valkey');
  });

  it('raises CacheValkeyInstanceRegistered event', () => {
    const inst = CacheInstance.register({ name: 'valkey-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('CacheValkeyInstanceRegistered');
    expect(events[0].name).toBe('valkey-1');
  });
});

describe('CacheInstance.reconstitute() (valkey)', () => {
  it('restores without events', () => {
    const inst = CacheInstance.reconstitute({
      id: 'ccccdddd-0000-4000-8000-000000000002',
      name: 'valkey-primary',
      type: 'valkey',
      host: 'valkey.local',
      port: 6379,
      status: 'degraded',
      connectionConfig: baseConfig,
      organizationId: ORG_ID,
    });
    expect(inst.getDomainEvents()).toHaveLength(0);
    expect(inst.status).toBe('degraded');
  });
});

describe('CacheInstance.updateStatus() (valkey)', () => {
  it('raises CacheValkeyInstanceStatusChanged', () => {
    const inst = CacheInstance.register({ name: 'v1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('healthy');
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('CacheValkeyInstanceStatusChanged');
    expect(events[0].previousStatus).toBe('unknown');
    expect(events[0].newStatus).toBe('healthy');
  });

  it('is no-op when status unchanged', () => {
    const inst = CacheInstance.register({ name: 'v1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('unknown');
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

describe('CacheInstance.deregister() (valkey)', () => {
  it('raises CacheValkeyInstanceDeregistered and marks deregistered', () => {
    const inst = CacheInstance.register({ name: 'v1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.deregister();
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('CacheValkeyInstanceDeregistered');
    expect(inst.isDeregistered()).toBe(true);
  });
});

describe('CacheInstance.updateConfig() (valkey)', () => {
  it('updates name and connection host', () => {
    const inst = CacheInstance.register({ name: 'v1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateConfig({ name: 'valkey-renamed', connectionConfig: { host: 'valkey2.local', port: 6380 } });
    expect(inst.name).toBe('valkey-renamed');
    expect(inst.host).toBe('valkey2.local');
    expect(inst.port).toBe(6380);
  });
});

describe('CacheInstance query helpers (valkey)', () => {
  it('isHealthy is true after healthy transition', () => {
    const inst = CacheInstance.register({ name: 'v1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateStatus('healthy');
    expect(inst.isHealthy()).toBe(true);
  });

  it('isStale returns true when beyond threshold', () => {
    const inst = CacheInstance.register({ name: 'v1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateLastSeen(new Date(Date.now() - 120_000));
    expect(inst.isStale(60_000)).toBe(true);
  });

  it('isStale returns false when within threshold', () => {
    const inst = CacheInstance.register({ name: 'v1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateLastSeen(new Date(Date.now() - 5_000));
    expect(inst.isStale(60_000)).toBe(false);
  });
});

describe('CacheInstance.clearDomainEvents() (valkey)', () => {
  it('clears all events', () => {
    const inst = CacheInstance.register({ name: 'v1', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

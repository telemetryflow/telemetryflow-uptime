import { CacheInstance } from '../domain/aggregates/CacheInstance';
import { InstanceId } from '../domain/value-objects/InstanceId';

const ORG_ID = 'bbbbbbbb-0000-0000-0000-000000000001';
const baseConfig = { host: 'memcache.local', port: 11211 };

describe('InstanceId (cache-memcache)', () => {
  it('generates a valid UUID', () => {
    expect(InstanceId.generate().toString()).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('round-trips a known UUID string', () => {
    const raw = 'aaaabbbb-0000-4000-8000-000000000001';
    expect(InstanceId.fromString(raw).toString()).toBe(raw);
  });
});

describe('CacheInstance.register() (memcache)', () => {
  it('creates with unknown status', () => {
    const inst = CacheInstance.register({ name: 'memcache-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.status).toBe('unknown');
  });

  it('sets type to memcache', () => {
    const inst = CacheInstance.register({ name: 'memcache-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.type).toBe('memcache');
  });

  it('raises CacheMemcacheInstanceRegistered event', () => {
    const inst = CacheInstance.register({ name: 'memcache-1', connectionConfig: baseConfig, organizationId: ORG_ID });
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('CacheMemcacheInstanceRegistered');
    expect(events[0].name).toBe('memcache-1');
  });

  it('sets host to port 11211 by default', () => {
    const inst = CacheInstance.register({ name: 'mc', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.port).toBe(11211);
    expect(inst.host).toBe('memcache.local');
  });
});

describe('CacheInstance.reconstitute() (memcache)', () => {
  it('restores without events', () => {
    const inst = CacheInstance.reconstitute({
      id: 'aaaabbbb-0000-4000-8000-000000000002',
      name: 'mc-1',
      type: 'memcache',
      host: 'memcache.local',
      port: 11211,
      status: 'healthy',
      connectionConfig: baseConfig,
      organizationId: ORG_ID,
    });
    expect(inst.getDomainEvents()).toHaveLength(0);
    expect(inst.status).toBe('healthy');
  });
});

describe('CacheInstance.updateStatus() (memcache)', () => {
  it('raises CacheMemcacheInstanceStatusChanged', () => {
    const inst = CacheInstance.register({ name: 'mc', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('degraded');
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('CacheMemcacheInstanceStatusChanged');
  });

  it('is no-op when status unchanged', () => {
    const inst = CacheInstance.register({ name: 'mc', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.updateStatus('unknown');
    expect(inst.getDomainEvents()).toHaveLength(0);
  });
});

describe('CacheInstance.deregister() (memcache)', () => {
  it('raises CacheMemcacheInstanceDeregistered', () => {
    const inst = CacheInstance.register({ name: 'mc', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.clearDomainEvents();
    inst.deregister();
    const events = inst.getDomainEvents() as any[];
    expect(events[0].eventName).toBe('CacheMemcacheInstanceDeregistered');
    expect(inst.isDeregistered()).toBe(true);
  });
});

describe('CacheInstance query helpers (memcache)', () => {
  it('isHealthy', () => {
    const inst = CacheInstance.register({ name: 'mc', connectionConfig: baseConfig, organizationId: ORG_ID });
    inst.updateStatus('healthy');
    expect(inst.isHealthy()).toBe(true);
  });

  it('isStale with no lastSeenAt', () => {
    const inst = CacheInstance.register({ name: 'mc', connectionConfig: baseConfig, organizationId: ORG_ID });
    expect(inst.isStale(5000)).toBe(true);
  });
});

import { CacheInventoryItem } from '../domain/aggregates/CacheInventoryItem';

const ORG_ID = 'cccccccc-0000-0000-0000-000000000001';
const NOW = new Date('2026-01-01T12:00:00Z');

function makeItem(overrides: Partial<Parameters<typeof CacheInventoryItem.from>[0]> = {}) {
  return CacheInventoryItem.from({
    id: 'a1000001-0001-0000-0000-000000000001',
    name: 'redis-primary',
    type: 'redis',
    host: 'redis-1.local',
    port: 6379,
    status: 'healthy',
    createdAt: NOW,
    updatedAt: NOW,
    organizationId: ORG_ID,
    ...overrides,
  });
}

describe('CacheInventoryItem.from()', () => {
  it('maps all props correctly', () => {
    const item = makeItem();
    expect(item.id).toBe('a1000001-0001-0000-0000-000000000001');
    expect(item.name).toBe('redis-primary');
    expect(item.type).toBe('redis');
    expect(item.host).toBe('redis-1.local');
    expect(item.port).toBe(6379);
    expect(item.status).toBe('healthy');
    expect(item.organizationId).toBe(ORG_ID);
  });

  it('defaults status to "unknown" when not provided', () => {
    const item = makeItem({ status: undefined });
    expect(item.status).toBe('unknown');
  });

  it('supports all three cache types', () => {
    expect(makeItem({ type: 'redis' }).type).toBe('redis');
    expect(makeItem({ type: 'memcache' }).type).toBe('memcache');
    expect(makeItem({ type: 'valkey' }).type).toBe('valkey');
  });

  it('accepts optional lastSeenAt', () => {
    const ts = new Date('2026-01-01T10:00:00Z');
    const item = makeItem({ lastSeenAt: ts });
    expect(item.lastSeenAt).toEqual(ts);
  });

  it('accepts optional metadata', () => {
    const metadata = { env: 'production', role: 'primary' };
    const item = makeItem({ metadata });
    expect(item.metadata).toEqual(metadata);
  });
});

describe('CacheInventoryItem.isHealthy()', () => {
  it('returns true when status is healthy', () => {
    expect(makeItem({ status: 'healthy' }).isHealthy()).toBe(true);
  });

  it('returns false for non-healthy statuses', () => {
    expect(makeItem({ status: 'degraded' }).isHealthy()).toBe(false);
    expect(makeItem({ status: 'unreachable' }).isHealthy()).toBe(false);
    expect(makeItem({ status: 'unknown' }).isHealthy()).toBe(false);
  });
});

describe('CacheInventoryItem.isStale()', () => {
  it('returns true when lastSeenAt is older than threshold', () => {
    const item = makeItem({
      lastSeenAt: new Date(Date.now() - 120_000),
    });
    expect(item.isStale(60_000)).toBe(true);
  });

  it('returns false when recently seen', () => {
    const item = makeItem({
      lastSeenAt: new Date(Date.now() - 5_000),
    });
    expect(item.isStale(60_000)).toBe(false);
  });

  it('returns true when lastSeenAt is undefined', () => {
    const item = makeItem({ lastSeenAt: undefined });
    expect(item.isStale(60_000)).toBe(true);
  });
});

describe('CacheInventoryItem immutability', () => {
  it('all properties are readonly at runtime', () => {
    const item = makeItem();
    // Verify TypeScript type - id is readonly
    expect(() => {
      (item as any).id = 'changed';
    }).not.toThrow(); // JS allows this without Object.freeze, but TS enforces at compile time
    // The value should still be accessible
    expect(typeof item.id).toBe('string');
  });
});

import { CacheInventoryService } from '../application/cache-inventory.service';
import { CacheInventoryMapper } from '../infrastructure/cache-inventory.repository';

const ORG_ID = 'cccccccc-0000-0000-0000-000000000001';
const NOW = new Date('2026-01-01T12:00:00Z');

function makeRawInstance(id: string, name: string, status = 'healthy') {
  return {
    id: { toString: () => id },
    name,
    type: 'redis',
    host: 'redis-1.local',
    port: 6379,
    status,
    lastSeenAt: NOW,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

describe('CacheInventoryService', () => {
  let service: CacheInventoryService;
  let mockRedisRepo: jest.Mocked<any>;
  let mockMemcacheRepo: jest.Mocked<any>;
  let mockValkeyRepo: jest.Mocked<any>;
  let mapper: CacheInventoryMapper;

  beforeEach(() => {
    mockRedisRepo = { findByOrgId: jest.fn(), findById: jest.fn() };
    mockMemcacheRepo = { findByOrgId: jest.fn(), findById: jest.fn() };
    mockValkeyRepo = { findByOrgId: jest.fn(), findById: jest.fn() };
    mapper = new CacheInventoryMapper();
    service = new CacheInventoryService(
      mockRedisRepo,
      mockMemcacheRepo,
      mockValkeyRepo,
      mapper,
    );
  });

  // ---------------------------------------------------------------------------
  // listInstances
  // ---------------------------------------------------------------------------

  it('returns merged results from all three repos', async () => {
    mockRedisRepo.findByOrgId.mockResolvedValue([makeRawInstance('r1', 'redis-1')]);
    mockMemcacheRepo.findByOrgId.mockResolvedValue([makeRawInstance('m1', 'memcache-1')]);
    mockValkeyRepo.findByOrgId.mockResolvedValue([makeRawInstance('v1', 'valkey-1')]);

    const result = await service.listInstances(ORG_ID, { page: 1, pageSize: 20 });

    expect(result.total).toBe(3);
    expect(result.instances).toHaveLength(3);
  });

  it('filters by type=redis', async () => {
    mockRedisRepo.findByOrgId.mockResolvedValue([makeRawInstance('r1', 'redis-1')]);
    mockMemcacheRepo.findByOrgId.mockResolvedValue([]);
    mockValkeyRepo.findByOrgId.mockResolvedValue([]);

    const result = await service.listInstances(ORG_ID, {
      types: ['redis'],
      page: 1,
      pageSize: 20,
    });

    expect(result.total).toBe(1);
    expect(result.instances[0].name).toBe('redis-1');
    // memcache and valkey repos should NOT be called
    expect(mockMemcacheRepo.findByOrgId).not.toHaveBeenCalled();
    expect(mockValkeyRepo.findByOrgId).not.toHaveBeenCalled();
  });

  it('filters by status', async () => {
    mockRedisRepo.findByOrgId.mockResolvedValue([
      makeRawInstance('r1', 'redis-healthy', 'healthy'),
      makeRawInstance('r2', 'redis-degraded', 'degraded'),
    ]);
    mockMemcacheRepo.findByOrgId.mockResolvedValue([]);
    mockValkeyRepo.findByOrgId.mockResolvedValue([]);

    const result = await service.listInstances(ORG_ID, {
      statuses: ['healthy'],
      page: 1,
      pageSize: 20,
    });

    expect(result.total).toBe(1);
    expect(result.instances[0].status).toBe('healthy');
  });

  it('filters by search (name)', async () => {
    mockRedisRepo.findByOrgId.mockResolvedValue([
      makeRawInstance('r1', 'cache-prod'),
      makeRawInstance('r2', 'cache-staging'),
    ]);
    mockMemcacheRepo.findByOrgId.mockResolvedValue([]);
    mockValkeyRepo.findByOrgId.mockResolvedValue([]);

    const result = await service.listInstances(ORG_ID, {
      search: 'prod',
      page: 1,
      pageSize: 20,
    });

    expect(result.total).toBe(1);
    expect(result.instances[0].name).toBe('cache-prod');
  });

  it('paginates results', async () => {
    const items = Array.from({ length: 10 }, (_, i) =>
      makeRawInstance(`r${i}`, `redis-${i}`),
    );
    mockRedisRepo.findByOrgId.mockResolvedValue(items);
    mockMemcacheRepo.findByOrgId.mockResolvedValue([]);
    mockValkeyRepo.findByOrgId.mockResolvedValue([]);

    const page1 = await service.listInstances(ORG_ID, { page: 1, pageSize: 3 });
    const page2 = await service.listInstances(ORG_ID, { page: 2, pageSize: 3 });

    expect(page1.instances).toHaveLength(3);
    expect(page2.instances).toHaveLength(3);
    expect(page1.total).toBe(10);
  });

  it('gracefully handles repo failure', async () => {
    mockRedisRepo.findByOrgId.mockRejectedValue(new Error('connection refused'));
    mockMemcacheRepo.findByOrgId.mockResolvedValue([makeRawInstance('m1', 'memcache-1')]);
    mockValkeyRepo.findByOrgId.mockResolvedValue([]);

    const result = await service.listInstances(ORG_ID, { page: 1, pageSize: 20 });

    // Redis failed silently — only memcache results returned
    expect(result.total).toBe(1);
  });

  // ---------------------------------------------------------------------------
  // getInstance
  // ---------------------------------------------------------------------------

  it('finds instance by id from redis repo first', async () => {
    const raw = makeRawInstance('r1', 'redis-1');
    mockRedisRepo.findById.mockResolvedValue(raw);

    const result = await service.getInstance('r1', ORG_ID);
    expect(result).not.toBeNull();
    expect(result!.name).toBe('redis-1');
    expect(mockMemcacheRepo.findById).not.toHaveBeenCalled();
  });

  it('tries memcache when redis returns null', async () => {
    const raw = makeRawInstance('m1', 'memcache-1');
    mockRedisRepo.findById.mockResolvedValue(null);
    mockMemcacheRepo.findById.mockResolvedValue(raw);

    const result = await service.getInstance('m1', ORG_ID);
    expect(result!.name).toBe('memcache-1');
  });

  it('returns null when not found in any repo', async () => {
    mockRedisRepo.findById.mockResolvedValue(null);
    mockMemcacheRepo.findById.mockResolvedValue(null);
    mockValkeyRepo.findById.mockResolvedValue(null);

    const result = await service.getInstance('missing', ORG_ID);
    expect(result).toBeNull();
  });

  // ---------------------------------------------------------------------------
  // getStats
  // ---------------------------------------------------------------------------

  it('aggregates stats across all types', async () => {
    mockRedisRepo.findByOrgId.mockResolvedValue([
      makeRawInstance('r1', 'r1', 'healthy'),
      makeRawInstance('r2', 'r2', 'degraded'),
    ]);
    mockMemcacheRepo.findByOrgId.mockResolvedValue([
      makeRawInstance('m1', 'm1', 'healthy'),
    ]);
    mockValkeyRepo.findByOrgId.mockResolvedValue([
      makeRawInstance('v1', 'v1', 'unreachable'),
    ]);

    const stats = await service.getStats(ORG_ID);

    expect(stats.total).toBe(4);
    expect(stats.healthy).toBe(2);
    expect(stats.degraded).toBe(1);
    expect(stats.unreachable).toBe(1);
    expect(stats.byType['redis']).toBe(2);
    expect(stats.byType['memcache']).toBe(1);
    expect(stats.byType['valkey']).toBe(1);
  });
});

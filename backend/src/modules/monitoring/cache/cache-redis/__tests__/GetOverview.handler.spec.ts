import { GetOverviewHandler } from '../application/handlers/GetOverview.handler';
import { GetOverviewQuery } from '../application/queries/GetOverview.query';
import { CacheInstance } from '../domain/aggregates/CacheInstance';

const ORG_ID = 'aaaaaaaa-0000-0000-0000-000000000001';

jest.mock('@/shared/cache/MetricsCache', () => ({
  MetricsCache: { buildKey: (p: any) => `key:${p.org}` },
  getModuleCache: () => ({ get: jest.fn().mockReturnValue(null), set: jest.fn() }),
}));

function makeInstance(status: string) {
  const inst = CacheInstance.register({
    name: `redis-${status}`,
    connectionConfig: { host: 'redis.local', port: 6379 },
    organizationId: ORG_ID,
  });
  inst.clearDomainEvents();
  // Directly set status (bypass event check for test brevity)
  (inst as any).status = status;
  return inst;
}

describe('GetOverviewHandler', () => {
  let handler: GetOverviewHandler;
  let mockRepo: jest.Mocked<any>;

  beforeEach(() => {
    mockRepo = { findByOrgId: jest.fn() };
    handler = new GetOverviewHandler(mockRepo);
  });

  it('returns correct tallies for mixed statuses', async () => {
    mockRepo.findByOrgId.mockResolvedValue([
      makeInstance('healthy'),
      makeInstance('degraded'),
      makeInstance('unreachable'),
      makeInstance('unknown'),
      makeInstance('healthy'),
    ]);

    const result = await handler.execute(new GetOverviewQuery(ORG_ID));
    expect(result.totalInstances).toBe(5);
    expect(result.healthy).toBe(2);
    expect(result.degraded).toBe(1);
    expect(result.unreachable).toBe(1);
    expect(result.unknown).toBe(1);
  });

  it('returns empty overview when no instances exist', async () => {
    mockRepo.findByOrgId.mockResolvedValue([]);
    const result = await handler.execute(new GetOverviewQuery(ORG_ID));
    expect(result.totalInstances).toBe(0);
    expect(result.instances).toHaveLength(0);
  });

  it('includes instance summaries in response', async () => {
    mockRepo.findByOrgId.mockResolvedValue([makeInstance('healthy')]);
    const result = await handler.execute(new GetOverviewQuery(ORG_ID));
    expect(result.instances[0].status).toBe('healthy');
    expect(result.instances[0].host).toBe('redis.local');
  });

  it('returns all-unknown when statuses are not set', async () => {
    mockRepo.findByOrgId.mockResolvedValue([makeInstance('unknown'), makeInstance('unknown')]);
    const result = await handler.execute(new GetOverviewQuery(ORG_ID));
    expect(result.unknown).toBe(2);
    expect(result.healthy).toBe(0);
  });
});

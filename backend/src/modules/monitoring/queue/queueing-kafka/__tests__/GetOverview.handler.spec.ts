import { GetOverviewHandler } from '../application/handlers/GetOverview.handler';
import { GetOverviewQuery } from '../application/queries/GetOverview.query';
import { QueueInstance } from '../domain/aggregates/QueueInstance';

const ORG_ID = 'dddddddd-0000-0000-0000-000000000001';

jest.mock('@/shared/cache/MetricsCache', () => ({
  MetricsCache: { buildKey: (p: any) => `key:${p.org}` },
  getModuleCache: () => ({ get: jest.fn().mockReturnValue(null), set: jest.fn() }),
}));

function makeInstance(status: string) {
  const inst = QueueInstance.register({
    name: `kafka-${status}`,
    connectionConfig: { host: 'kafka.local', port: 9092 },
    organizationId: ORG_ID,
  });
  inst.clearDomainEvents();
  (inst as any).status = status;
  return inst;
}

describe('GetOverviewHandler (queueing-kafka)', () => {
  let handler: GetOverviewHandler;
  let mockRepo: jest.Mocked<any>;

  beforeEach(() => {
    mockRepo = { findByOrgId: jest.fn() };
    handler = new GetOverviewHandler(mockRepo);
  });

  it('returns correct tallies', async () => {
    mockRepo.findByOrgId.mockResolvedValue([
      makeInstance('healthy'),
      makeInstance('healthy'),
      makeInstance('degraded'),
      makeInstance('unreachable'),
      makeInstance('unknown'),
    ]);
    const result = await handler.execute(new GetOverviewQuery(ORG_ID));
    expect(result.totalInstances).toBe(5);
    expect(result.healthy).toBe(2);
    expect(result.degraded).toBe(1);
    expect(result.unreachable).toBe(1);
    expect(result.unknown).toBe(1);
  });

  it('returns zero counts for empty instance list', async () => {
    mockRepo.findByOrgId.mockResolvedValue([]);
    const result = await handler.execute(new GetOverviewQuery(ORG_ID));
    expect(result.totalInstances).toBe(0);
    expect(result.healthy).toBe(0);
  });

  it('includes instance summaries', async () => {
    mockRepo.findByOrgId.mockResolvedValue([makeInstance('healthy')]);
    const result = await handler.execute(new GetOverviewQuery(ORG_ID));
    expect(result.instances[0].host).toBe('kafka.local');
    expect(result.instances[0].port).toBe(9092);
  });
});

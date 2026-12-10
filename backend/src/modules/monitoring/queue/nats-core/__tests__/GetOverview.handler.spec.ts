import { GetOverviewHandler } from '../application/handlers/GetOverview.handler';
import { GetOverviewQuery } from '../application/queries/GetOverview.query';
import { NatsCoreInstance } from '../domain/aggregates/NatsCoreInstance';
import { InstanceId } from '../domain/value-objects/InstanceId';

const ORG_ID = 'aaaaaaaa-0000-0000-0000-000000000001';

function makeInstance(status: string): NatsCoreInstance {
  return NatsCoreInstance.reconstitute({
    id: InstanceId.generate().toString(),
    name: `nats-${status}`,
    type: 'nats-core',
    host: 'nats-1.local',
    port: 4222,
    status,
    connectionConfig: { host: 'nats-1.local', port: 4222 },
    organizationId: ORG_ID,
  });
}

describe('GetOverviewHandler', () => {
  let handler: GetOverviewHandler;
  let mockRepo: jest.Mocked<any>;

  beforeEach(() => {
    mockRepo = {
      findByOrgId: jest.fn(),
    };
    handler = new GetOverviewHandler(mockRepo);
  });

  it('returns zero counts for empty org', async () => {
    mockRepo.findByOrgId.mockResolvedValue([]);
    const result = await handler.execute(new GetOverviewQuery(ORG_ID));

    expect(result.totalInstances).toBe(0);
    expect(result.healthy).toBe(0);
    expect(result.degraded).toBe(0);
    expect(result.unreachable).toBe(0);
    expect(result.unknown).toBe(0);
    expect(result.instances).toHaveLength(0);
  });

  it('correctly counts statuses', async () => {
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

  it('includes instance summaries with correct shape', async () => {
    const inst = makeInstance('healthy');
    mockRepo.findByOrgId.mockResolvedValue([inst]);

    const result = await handler.execute(new GetOverviewQuery(ORG_ID));
    const summary = result.instances[0];

    expect(summary.id).toBe(inst.id.toString());
    expect(summary.name).toBe(inst.name);
    expect(summary.status).toBe('healthy');
    expect(summary.host).toBe('nats-1.local');
    expect(summary.port).toBe(4222);
  });

  it('returns cached result on second call', async () => {
    mockRepo.findByOrgId.mockResolvedValue([makeInstance('healthy')]);
    await handler.execute(new GetOverviewQuery(ORG_ID));
    await handler.execute(new GetOverviewQuery(ORG_ID));

    // Should only call repo once due to caching
    expect(mockRepo.findByOrgId).toHaveBeenCalledTimes(1);
  });
});

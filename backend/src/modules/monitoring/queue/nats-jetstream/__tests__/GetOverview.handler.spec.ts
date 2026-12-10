import { GetOverviewHandler } from '../application/handlers/GetOverview.handler';
import { GetOverviewQuery } from '../application/queries/GetOverview.query';
import { NatsJetstreamInstance } from '../domain/aggregates/NatsJetstreamInstance';
import { InstanceId } from '../domain/value-objects/InstanceId';

const ORG_ID = 'bbbbbbbb-0000-0000-0000-000000000001';

function makeInstance(status: string): NatsJetstreamInstance {
  return NatsJetstreamInstance.reconstitute({
    id: InstanceId.generate().toString(),
    name: `nats-js-${status}`,
    type: 'nats-jetstream',
    host: 'nats-js-1.local',
    port: 4222,
    status,
    connectionConfig: { host: 'nats-js-1.local', port: 4222 },
    organizationId: ORG_ID,
  });
}

describe('GetOverviewHandler (JetStream)', () => {
  let handler: GetOverviewHandler;
  let mockRepo: jest.Mocked<any>;

  beforeEach(() => {
    mockRepo = { findByOrgId: jest.fn() };
    handler = new GetOverviewHandler(mockRepo);
  });

  it('returns zero counts for empty org', async () => {
    mockRepo.findByOrgId.mockResolvedValue([]);
    const result = await handler.execute(new GetOverviewQuery(ORG_ID));

    expect(result.totalInstances).toBe(0);
    expect(result.healthy).toBe(0);
  });

  it('counts statuses correctly', async () => {
    mockRepo.findByOrgId.mockResolvedValue([
      makeInstance('healthy'),
      makeInstance('degraded'),
      makeInstance('unreachable'),
    ]);

    const result = await handler.execute(new GetOverviewQuery(ORG_ID));
    expect(result.totalInstances).toBe(3);
    expect(result.healthy).toBe(1);
    expect(result.degraded).toBe(1);
    expect(result.unreachable).toBe(1);
  });

  it('includes instance summaries', async () => {
    mockRepo.findByOrgId.mockResolvedValue([makeInstance('healthy')]);
    const result = await handler.execute(new GetOverviewQuery(ORG_ID));

    expect(result.instances[0].status).toBe('healthy');
    expect(result.instances[0].host).toBe('nats-js-1.local');
  });
});

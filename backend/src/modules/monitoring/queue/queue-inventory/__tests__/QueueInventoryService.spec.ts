import { QueueInventoryService } from '../application/queue-inventory.service';

const ORG_ID = 'dddddddd-0000-0000-0000-000000000001';
const NOW = new Date('2026-01-01T12:00:00Z');

function makeRaw(id: string, name: string, type = 'kafka', status = 'healthy') {
  return {
    id: { toString: () => id },
    name,
    type,
    host: `${type}-host.local`,
    port: 9092,
    status,
    lastSeenAt: NOW,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

describe('QueueInventoryService', () => {
  let service: QueueInventoryService;
  let mockKafkaRepo: jest.Mocked<any>;
  let mockConfluentRepo: jest.Mocked<any>;
  let mockRabbitmqRepo: jest.Mocked<any>;
  let mockNatsCoreRepo: jest.Mocked<any>;
  let mockNatsJetstreamRepo: jest.Mocked<any>;

  beforeEach(() => {
    mockKafkaRepo = { findByOrgId: jest.fn(), findById: jest.fn() };
    mockConfluentRepo = { findByOrgId: jest.fn(), findById: jest.fn() };
    mockRabbitmqRepo = { findByOrgId: jest.fn(), findById: jest.fn() };
    mockNatsCoreRepo = { findByOrgId: jest.fn(), findById: jest.fn() };
    mockNatsJetstreamRepo = { findByOrgId: jest.fn(), findById: jest.fn() };

    service = new QueueInventoryService(
      mockKafkaRepo,
      mockConfluentRepo,
      mockRabbitmqRepo,
      mockNatsCoreRepo,
      mockNatsJetstreamRepo,
    );
  });

  // ---------------------------------------------------------------------------
  // listInstances
  // ---------------------------------------------------------------------------

  it('returns merged results from all 5 repos', async () => {
    mockKafkaRepo.findByOrgId.mockResolvedValue([makeRaw('k1', 'kafka-1', 'kafka')]);
    mockConfluentRepo.findByOrgId.mockResolvedValue([makeRaw('c1', 'confluent-1', 'confluent-kafka')]);
    mockRabbitmqRepo.findByOrgId.mockResolvedValue([makeRaw('r1', 'rabbitmq-1', 'rabbitmq')]);
    mockNatsCoreRepo.findByOrgId.mockResolvedValue([makeRaw('n1', 'nats-core-1', 'nats-core')]);
    mockNatsJetstreamRepo.findByOrgId.mockResolvedValue([makeRaw('j1', 'nats-js-1', 'nats-jetstream')]);

    const result = await service.listInstances(ORG_ID, {});
    expect(result.total).toBe(5);
  });

  it('filters by type=nats-core', async () => {
    mockNatsCoreRepo.findByOrgId.mockResolvedValue([makeRaw('n1', 'nats-core-1', 'nats-core')]);

    const result = await service.listInstances(ORG_ID, { type: 'nats-core' });
    expect(result.total).toBe(1);
    expect(result.instances[0].type).toBe('nats-core');

    // Other repos should NOT be called
    expect(mockKafkaRepo.findByOrgId).not.toHaveBeenCalled();
    expect(mockNatsJetstreamRepo.findByOrgId).not.toHaveBeenCalled();
  });

  it('filters by type=nats-jetstream', async () => {
    mockNatsJetstreamRepo.findByOrgId.mockResolvedValue([makeRaw('j1', 'nats-js-1', 'nats-jetstream')]);

    const result = await service.listInstances(ORG_ID, { type: 'nats-jetstream' });
    expect(result.total).toBe(1);
    expect(result.instances[0].type).toBe('nats-jetstream');
  });

  it('filters by status', async () => {
    mockKafkaRepo.findByOrgId.mockResolvedValue([
      makeRaw('k1', 'kafka-healthy', 'kafka', 'healthy'),
      makeRaw('k2', 'kafka-degraded', 'kafka', 'degraded'),
    ]);
    mockConfluentRepo.findByOrgId.mockResolvedValue([]);
    mockRabbitmqRepo.findByOrgId.mockResolvedValue([]);
    mockNatsCoreRepo.findByOrgId.mockResolvedValue([]);
    mockNatsJetstreamRepo.findByOrgId.mockResolvedValue([]);

    const result = await service.listInstances(ORG_ID, { status: 'healthy' });
    expect(result.total).toBe(1);
    expect(result.instances[0].status).toBe('healthy');
  });

  it('filters by search (name)', async () => {
    mockKafkaRepo.findByOrgId.mockResolvedValue([
      makeRaw('k1', 'prod-kafka', 'kafka'),
      makeRaw('k2', 'staging-kafka', 'kafka'),
    ]);
    mockConfluentRepo.findByOrgId.mockResolvedValue([]);
    mockRabbitmqRepo.findByOrgId.mockResolvedValue([]);
    mockNatsCoreRepo.findByOrgId.mockResolvedValue([]);
    mockNatsJetstreamRepo.findByOrgId.mockResolvedValue([]);

    const result = await service.listInstances(ORG_ID, { search: 'prod' });
    expect(result.total).toBe(1);
    expect(result.instances[0].name).toBe('prod-kafka');
  });

  it('paginates results', async () => {
    const items = Array.from({ length: 8 }, (_, i) => makeRaw(`k${i}`, `kafka-${i}`, 'kafka'));
    mockKafkaRepo.findByOrgId.mockResolvedValue(items);
    mockConfluentRepo.findByOrgId.mockResolvedValue([]);
    mockRabbitmqRepo.findByOrgId.mockResolvedValue([]);
    mockNatsCoreRepo.findByOrgId.mockResolvedValue([]);
    mockNatsJetstreamRepo.findByOrgId.mockResolvedValue([]);

    const result = await service.listInstances(ORG_ID, { page: 2, pageSize: 3 });
    expect(result.instances).toHaveLength(3);
    expect(result.total).toBe(8);
    expect(result.totalPages).toBe(3);
  });

  // ---------------------------------------------------------------------------
  // getInstance
  // ---------------------------------------------------------------------------

  it('finds kafka instance by id', async () => {
    const raw = makeRaw('k1', 'kafka-1', 'kafka');
    mockKafkaRepo.findById.mockResolvedValue(raw);

    const result = await service.getInstance('k1', ORG_ID);
    expect(result.name).toBe('kafka-1');
    expect(mockConfluentRepo.findById).not.toHaveBeenCalled();
  });

  it('searches all repos when kafka returns null', async () => {
    const raw = makeRaw('n1', 'nats-core-1', 'nats-core');
    mockKafkaRepo.findById.mockResolvedValue(null);
    mockConfluentRepo.findById.mockResolvedValue(null);
    mockRabbitmqRepo.findById.mockResolvedValue(null);
    mockNatsCoreRepo.findById.mockResolvedValue(raw);

    const result = await service.getInstance('n1', ORG_ID);
    expect(result.name).toBe('nats-core-1');
  });

  it('throws NotFoundException when not found', async () => {
    mockKafkaRepo.findById.mockResolvedValue(null);
    mockConfluentRepo.findById.mockResolvedValue(null);
    mockRabbitmqRepo.findById.mockResolvedValue(null);
    mockNatsCoreRepo.findById.mockResolvedValue(null);
    mockNatsJetstreamRepo.findById.mockResolvedValue(null);

    await expect(service.getInstance('missing', ORG_ID)).rejects.toThrow('Queue instance missing not found');
  });

  // ---------------------------------------------------------------------------
  // getStats
  // ---------------------------------------------------------------------------

  it('aggregates stats across all 5 engine types', async () => {
    mockKafkaRepo.findByOrgId.mockResolvedValue([makeRaw('k1', 'kafka-1', 'kafka', 'healthy')]);
    mockConfluentRepo.findByOrgId.mockResolvedValue([makeRaw('c1', 'confluent-1', 'confluent-kafka', 'degraded')]);
    mockRabbitmqRepo.findByOrgId.mockResolvedValue([makeRaw('r1', 'rabbitmq-1', 'rabbitmq', 'healthy')]);
    mockNatsCoreRepo.findByOrgId.mockResolvedValue([makeRaw('n1', 'nats-core-1', 'nats-core', 'healthy')]);
    mockNatsJetstreamRepo.findByOrgId.mockResolvedValue([makeRaw('j1', 'nats-js-1', 'nats-jetstream', 'unreachable')]);

    const stats = await service.getStats(ORG_ID);

    expect(stats.total).toBe(5);
    expect(stats.healthy).toBe(3);
    expect(stats.degraded).toBe(1);
    expect(stats.unreachable).toBe(1);
    expect(stats.byType['kafka']).toBe(1);
    expect(stats.byType['confluent-kafka']).toBe(1);
    expect(stats.byType['rabbitmq']).toBe(1);
    expect(stats.byType['nats-core']).toBe(1);
    expect(stats.byType['nats-jetstream']).toBe(1);
  });
});

import { CreateCockroachdbInstanceHandler } from '../db-cockroachdb/application/commands/create-cockroachdb-instance.handler';
import { UpdateCockroachdbInstanceHandler } from '../db-cockroachdb/application/commands/update-cockroachdb-instance.handler';
import { DeleteCockroachdbInstanceHandler } from '../db-cockroachdb/application/commands/delete-cockroachdb-instance.handler';
import { SyncCockroachdbInstanceHandler } from '../db-cockroachdb/application/commands/sync-cockroachdb-instance.handler';
import { QueryCockroachdbInstancesHandler } from '../db-cockroachdb/application/queries/query-cockroachdb-instances.handler';
import { GetCockroachdbInstanceByIdHandler } from '../db-cockroachdb/application/queries/get-cockroachdb-instance-by-id.handler';
import { QueryCockroachdbMetricsHandler } from '../db-cockroachdb/application/queries/query-cockroachdb-metrics.handler';
import { QueryCockroachdbQueriesHandler } from '../db-cockroachdb/application/queries/query-cockroachdb-queries.handler';
import { QueryCockroachdbQueryFingerprintHandler } from '../db-cockroachdb/application/queries/query-cockroachdb-query-fingerprint.handler';
import { QueryCockroachdbContentionHandler } from '../db-cockroachdb/application/queries/query-cockroachdb-contention.handler';
import { QueryCockroachdbRangeHeatmapHandler } from '../db-cockroachdb/application/queries/query-cockroachdb-range-heatmap.handler';
import { CreateCockroachdbInstanceCommand } from '../db-cockroachdb/application/commands/create-cockroachdb-instance.command';
import { UpdateCockroachdbInstanceCommand } from '../db-cockroachdb/application/commands/update-cockroachdb-instance.command';
import { DeleteCockroachdbInstanceCommand } from '../db-cockroachdb/application/commands/delete-cockroachdb-instance.command';
import { SyncCockroachdbInstanceCommand } from '../db-cockroachdb/application/commands/sync-cockroachdb-instance.command';
import { QueryCockroachdbInstancesQuery } from '../db-cockroachdb/application/queries/query-cockroachdb-instances.query';
import { GetCockroachdbInstanceByIdQuery } from '../db-cockroachdb/application/queries/get-cockroachdb-instance-by-id.query';
import { QueryCockroachdbMetricsQuery } from '../db-cockroachdb/application/queries/query-cockroachdb-metrics.query';
import { QueryCockroachdbQueriesQuery } from '../db-cockroachdb/application/queries/query-cockroachdb-queries.query';
import { QueryCockroachdbQueryFingerprintQuery } from '../db-cockroachdb/application/queries/query-cockroachdb-query-fingerprint.query';
import { QueryCockroachdbContentionQuery } from '../db-cockroachdb/application/queries/query-cockroachdb-contention.query';
import { QueryCockroachdbRangeHeatmapQuery } from '../db-cockroachdb/application/queries/query-cockroachdb-range-heatmap.query';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

const makeInstance = (overrides: Record<string, any> = {}) => ({
  id: 'inst-001',
  organizationId: ORG_ID,
  workspaceId: 'ws-001',
  name: 'crdb-prod',
  host: '10.0.0.5',
  sqlPort: 26257,
  adminPort: 8080,
  clusterId: 'cluster-abc',
  description: 'Production cluster',
  version: '23.1',
  status: 'healthy',
  nodes: { total: 3, live: 3 },
  zoneConfigs: null,
  agentId: null,
  lastSeenAt: new Date('2026-01-01T00:00:00Z'),
  metadata: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

function createInstanceRepo() {
  return {
    save: jest.fn(),
    findById: jest.fn(),
    findByOrganization: jest.fn(),
    findByClusterId: jest.fn(),
    remove: jest.fn(),
  };
}

function createMetricsRepo() {
  return {
    queryTimeSeries: jest.fn(),
    queryRangeHeatmap: jest.fn(),
  };
}

function createQueriesRepo() {
  return {
    queryTopStatements: jest.fn(),
    queryStatementDetail: jest.fn(),
    queryContentionEvents: jest.fn(),
  };
}

describe('CreateCockroachdbInstanceHandler', () => {
  let handler: CreateCockroachdbInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new CreateCockroachdbInstanceHandler(instanceRepo as any);
  });

  it('should create instance with defaults', async () => {
    instanceRepo.findByClusterId.mockResolvedValue(null);
    const saved = makeInstance();
    instanceRepo.save.mockResolvedValue(saved);

    const cmd = new CreateCockroachdbInstanceCommand(
      ORG_ID, 'crdb-prod', '10.0.0.5',
    );
    const result = await handler.execute(cmd);

    expect(instanceRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG_ID,
        name: 'crdb-prod',
        host: '10.0.0.5',
        sqlPort: 26257,
        adminPort: 8080,
        clusterId: '',
        status: 'unknown',
      }),
    );
    expect(result).toEqual(saved);
  });

  it('should throw ConflictException when clusterId already exists', async () => {
    instanceRepo.findByClusterId.mockResolvedValue(makeInstance());

    const cmd = new CreateCockroachdbInstanceCommand(
      ORG_ID, 'crdb-prod', '10.0.0.5', 26257, 8080, 'cluster-abc',
    );

    await expect(handler.execute(cmd)).rejects.toThrow('already exists');
  });

  it('should allow creation without clusterId (no duplicate check)', async () => {
    instanceRepo.findByClusterId.mockResolvedValue(null);
    instanceRepo.save.mockResolvedValue(makeInstance());

    const cmd = new CreateCockroachdbInstanceCommand(ORG_ID, 'crdb-prod', '10.0.0.5');
    await handler.execute(cmd);

    expect(instanceRepo.findByClusterId).not.toHaveBeenCalled();
    expect(instanceRepo.save).toHaveBeenCalled();
  });

  it('should use provided optional fields', async () => {
    instanceRepo.findByClusterId.mockResolvedValue(null);
    instanceRepo.save.mockResolvedValue(makeInstance());

    const cmd = new CreateCockroachdbInstanceCommand(
      ORG_ID, 'crdb', '10.0.0.5', 26258, 8081, 'c-2', 'Test', { env: 'staging' },
    );

    await handler.execute(cmd);

    expect(instanceRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        sqlPort: 26258,
        adminPort: 8081,
        clusterId: 'c-2',
        description: 'Test',
        metadata: { env: 'staging' },
      }),
    );
  });
});

describe('UpdateCockroachdbInstanceHandler', () => {
  let handler: UpdateCockroachdbInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new UpdateCockroachdbInstanceHandler(instanceRepo as any);
  });

  it('should update instance fields', async () => {
    const existing = makeInstance();
    instanceRepo.findById.mockResolvedValue(existing);
    instanceRepo.save.mockResolvedValue(existing);

    const cmd = new UpdateCockroachdbInstanceCommand(
      'inst-001', ORG_ID, 'new-name', '10.0.0.6', 26258, 8081, 'new-cluster', 'Updated', { key: 'val' },
    );

    const result = await handler.execute(cmd);

    expect(existing.name).toBe('new-name');
    expect(existing.host).toBe('10.0.0.6');
    expect(existing.sqlPort).toBe(26258);
    expect(existing.adminPort).toBe(8081);
    expect(existing.clusterId).toBe('new-cluster');
    expect(existing.description).toBe('Updated');
    expect(existing.metadata).toEqual({ key: 'val' });
    expect(instanceRepo.save).toHaveBeenCalledWith(existing);
    expect(result).toEqual({ id: 'inst-001' });
  });

  it('should throw NotFoundException when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const cmd = new UpdateCockroachdbInstanceCommand('inst-999', ORG_ID, 'x');

    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });

  it('should not modify fields that are undefined', async () => {
    const existing = makeInstance();
    instanceRepo.findById.mockResolvedValue(existing);
    instanceRepo.save.mockResolvedValue(existing);

    const cmd = new UpdateCockroachdbInstanceCommand('inst-001', ORG_ID);

    await handler.execute(cmd);

    expect(existing.name).toBe('crdb-prod');
    expect(existing.host).toBe('10.0.0.5');
    expect(instanceRepo.save).toHaveBeenCalledWith(existing);
  });
});

describe('DeleteCockroachdbInstanceHandler', () => {
  let handler: DeleteCockroachdbInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new DeleteCockroachdbInstanceHandler(instanceRepo as any);
  });

  it('should remove existing instance', async () => {
    instanceRepo.findById.mockResolvedValue(makeInstance());
    instanceRepo.remove.mockResolvedValue(undefined);

    const cmd = new DeleteCockroachdbInstanceCommand('inst-001', ORG_ID);
    await handler.execute(cmd);

    expect(instanceRepo.remove).toHaveBeenCalledWith('inst-001', ORG_ID);
  });

  it('should throw NotFoundException when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const cmd = new DeleteCockroachdbInstanceCommand('inst-999', ORG_ID);
    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });
});

describe('SyncCockroachdbInstanceHandler', () => {
  let handler: SyncCockroachdbInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new SyncCockroachdbInstanceHandler(instanceRepo as any);
  });

  it('should update existing instance by clusterId', async () => {
    const existing = makeInstance();
    instanceRepo.findByClusterId.mockResolvedValue(existing);
    instanceRepo.save.mockResolvedValue(existing);

    const cmd = new SyncCockroachdbInstanceCommand(
      ORG_ID, 'cluster-abc', 'crdb-prod', '10.0.0.5', 26258, 8081, '24.1', { total: 5 }, 'healthy',
    );

    const result = await handler.execute(cmd);

    expect(existing.name).toBe('crdb-prod');
    expect(existing.host).toBe('10.0.0.5');
    expect(existing.sqlPort).toBe(26258);
    expect(existing.adminPort).toBe(8081);
    expect(existing.version).toBe('24.1');
    expect(existing.nodes).toEqual({ total: 5 });
    expect(existing.status).toBe('healthy');
    expect(existing.lastSeenAt).toBeInstanceOf(Date);
    expect(instanceRepo.save).toHaveBeenCalledWith(existing);
  });

  it('should create new instance when clusterId not found', async () => {
    instanceRepo.findByClusterId.mockResolvedValue(null);
    instanceRepo.save.mockResolvedValue(makeInstance());

    const cmd = new SyncCockroachdbInstanceCommand(
      ORG_ID, 'cluster-new', 'crdb-new', '10.0.0.10',
    );

    await handler.execute(cmd);

    expect(instanceRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG_ID,
        name: 'crdb-new',
        host: '10.0.0.10',
        sqlPort: 26257,
        adminPort: 8080,
        clusterId: 'cluster-new',
        status: 'unknown',
        lastSeenAt: expect.any(Date),
      }),
    );
  });

  it('should use defaults for new instance', async () => {
    instanceRepo.findByClusterId.mockResolvedValue(null);
    instanceRepo.save.mockResolvedValue(makeInstance());

    const cmd = new SyncCockroachdbInstanceCommand(
      ORG_ID, 'c-1', 'n', 'h', undefined, undefined, undefined, undefined, 'degraded',
    );

    await handler.execute(cmd);

    expect(instanceRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        sqlPort: 26257,
        adminPort: 8080,
        version: null,
        nodes: null,
        status: 'degraded',
      }),
    );
  });
});

describe('QueryCockroachdbInstancesHandler', () => {
  let handler: QueryCockroachdbInstancesHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new QueryCockroachdbInstancesHandler(instanceRepo as any);
  });

  it('should return paginated instances', async () => {
    const instances = [makeInstance(), makeInstance({ id: 'inst-002' })];
    instanceRepo.findByOrganization.mockResolvedValue([instances, 2]);

    const query = new QueryCockroachdbInstancesQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result.data).toHaveLength(2);
    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.totalPages).toBe(1);
  });

  it('should filter by status', async () => {
    const instances = [
      makeInstance({ status: 'healthy' }),
      makeInstance({ id: 'inst-002', status: 'degraded' }),
    ];
    instanceRepo.findByOrganization.mockResolvedValue([instances, 2]);

    const query = new QueryCockroachdbInstancesQuery(ORG_ID, 1, 20, 'healthy');
    const result = await handler.execute(query);

    expect(result.data).toHaveLength(1);
    expect(result.data[0].status).toBe('healthy');
  });

  it('should return empty for no instances', async () => {
    instanceRepo.findByOrganization.mockResolvedValue([[], 0]);

    const query = new QueryCockroachdbInstancesQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result.data).toEqual([]);
    expect(result.totalPages).toBe(0);
  });

  it('should compute correct totalPages', async () => {
    const instances = Array.from({ length: 5 }, (_, i) => makeInstance({ id: `inst-${i}` }));
    instanceRepo.findByOrganization.mockResolvedValue([instances, 25]);

    const query = new QueryCockroachdbInstancesQuery(ORG_ID, 1, 10);
    const result = await handler.execute(query);

    expect(result.totalPages).toBe(3);
  });
});

describe('GetCockroachdbInstanceByIdHandler', () => {
  let handler: GetCockroachdbInstanceByIdHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new GetCockroachdbInstanceByIdHandler(instanceRepo as any);
  });

  it('should return instance detail', async () => {
    instanceRepo.findById.mockResolvedValue(makeInstance());

    const query = new GetCockroachdbInstanceByIdQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result.id).toBe('inst-001');
    expect(result.name).toBe('crdb-prod');
    expect(result.host).toBe('10.0.0.5');
    expect(result.sqlPort).toBe(26257);
    expect(result.adminPort).toBe(8080);
    expect(result.clusterId).toBe('cluster-abc');
    expect(result.version).toBe('23.1');
    expect(result.status).toBe('healthy');
  });

  it('should throw NotFoundException when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const query = new GetCockroachdbInstanceByIdQuery('inst-999', ORG_ID);
    await expect(handler.execute(query)).rejects.toThrow('not found');
  });
});

describe('QueryCockroachdbMetricsHandler', () => {
  let handler: QueryCockroachdbMetricsHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new QueryCockroachdbMetricsHandler(metricsRepo as any);
  });

  it('should return metrics response', async () => {
    const series = [{ metricName: 'cpu', values: [] }];
    metricsRepo.queryTimeSeries.mockResolvedValue(series);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new QueryCockroachdbMetricsQuery('inst-001', ORG_ID, ['cpu'], from, to, 60);

    const result = await handler.execute(query);

    expect(result.instanceId).toBe('inst-001');
    expect(result.series).toEqual(series);
    expect(result.step).toBe(60);
    expect(metricsRepo.queryTimeSeries).toHaveBeenCalledWith(
      ORG_ID, 'inst-001', ['cpu'], from, to, 60,
    );
  });
});

describe('QueryCockroachdbQueriesHandler', () => {
  let handler: QueryCockroachdbQueriesHandler;
  let queriesRepo: ReturnType<typeof createQueriesRepo>;

  beforeEach(() => {
    queriesRepo = createQueriesRepo();
    handler = new QueryCockroachdbQueriesHandler(queriesRepo as any);
  });

  it('should return query stats', async () => {
    const stats = [{ fingerprint: 'SELECT $1', count: 100 }];
    queriesRepo.queryTopStatements.mockResolvedValue(stats);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new QueryCockroachdbQueriesQuery('inst-001', ORG_ID, from, to);

    const result = await handler.execute(query);

    expect(result.stats).toEqual(stats);
    expect(result.instanceId).toBe('inst-001');
  });

  it('should pass sort and limit to repo', async () => {
    queriesRepo.queryTopStatements.mockResolvedValue([]);

    const from = new Date();
    const to = new Date();
    const query = new QueryCockroachdbQueriesQuery('inst-001', ORG_ID, from, to, 'latency', 10);

    await handler.execute(query);

    expect(queriesRepo.queryTopStatements).toHaveBeenCalledWith(
      ORG_ID, 'inst-001', from, to, 'latency', 10,
    );
  });
});

describe('QueryCockroachdbQueryFingerprintHandler', () => {
  let handler: QueryCockroachdbQueryFingerprintHandler;
  let queriesRepo: ReturnType<typeof createQueriesRepo>;

  beforeEach(() => {
    queriesRepo = createQueriesRepo();
    handler = new QueryCockroachdbQueryFingerprintHandler(queriesRepo as any);
  });

  it('should return fingerprint detail', async () => {
    const detail = { id: 'fp-001', query: 'SELECT $1' };
    queriesRepo.queryStatementDetail.mockResolvedValue(detail);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new QueryCockroachdbQueryFingerprintQuery('inst-001', ORG_ID, 'fp-001', from, to);

    const result = await handler.execute(query);

    expect(result.fingerprintId).toBe('fp-001');
    expect(result.detail).toEqual(detail);
  });

  it('should throw NotFoundException when fingerprint not found', async () => {
    queriesRepo.queryStatementDetail.mockResolvedValue(null);

    const from = new Date();
    const to = new Date();
    const query = new QueryCockroachdbQueryFingerprintQuery('inst-001', ORG_ID, 'fp-999', from, to);

    await expect(handler.execute(query)).rejects.toThrow('not found');
  });
});

describe('QueryCockroachdbContentionHandler', () => {
  let handler: QueryCockroachdbContentionHandler;
  let queriesRepo: ReturnType<typeof createQueriesRepo>;

  beforeEach(() => {
    queriesRepo = createQueriesRepo();
    handler = new QueryCockroachdbContentionHandler(queriesRepo as any);
  });

  it('should return contention events', async () => {
    const events = [{ id: 'evt-001', blockingQuery: 'UPDATE' }];
    queriesRepo.queryContentionEvents.mockResolvedValue(events);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new QueryCockroachdbContentionQuery('inst-001', ORG_ID, from, to);

    const result = await handler.execute(query);

    expect(result.events).toEqual(events);
    expect(result.instanceId).toBe('inst-001');
  });
});

describe('QueryCockroachdbRangeHeatmapHandler', () => {
  let handler: QueryCockroachdbRangeHeatmapHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new QueryCockroachdbRangeHeatmapHandler(metricsRepo as any);
  });

  it('should return heatmap', async () => {
    const heatmap = { range1: { node1: 50 } };
    metricsRepo.queryRangeHeatmap.mockResolvedValue(heatmap);

    const query = new QueryCockroachdbRangeHeatmapQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result.instanceId).toBe('inst-001');
    expect(result.heatmap).toEqual(heatmap);
    expect(metricsRepo.queryRangeHeatmap).toHaveBeenCalledWith(ORG_ID, 'inst-001');
  });
});

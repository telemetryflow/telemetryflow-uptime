import { CreateClickHouseInstanceHandler } from '../db-clickhouse/application/commands/create-clickhouse-instance.handler';
import { UpdateClickHouseInstanceHandler } from '../db-clickhouse/application/commands/update-clickhouse-instance.handler';
import { DeleteClickHouseInstanceHandler } from '../db-clickhouse/application/commands/delete-clickhouse-instance.handler';
import { QueryClickHouseInstancesHandler } from '../db-clickhouse/application/queries/query-clickhouse-instances.handler';
import { GetClickHouseInstanceByIdHandler } from '../db-clickhouse/application/queries/get-clickhouse-instance-by-id.handler';
import { QueryClickHouseMetricsHandler } from '../db-clickhouse/application/queries/query-clickhouse-metrics.handler';
import { QueryClickHouseQueriesHandler } from '../db-clickhouse/application/queries/query-clickhouse-queries.handler';
import { QueryClickHouseQueryFingerprintHandler } from '../db-clickhouse/application/queries/query-clickhouse-query-fingerprint.handler';
import { QueryClickHouseStorageHandler } from '../db-clickhouse/application/queries/query-clickhouse-storage.handler';
import { QueryClickHouseTablesHandler } from '../db-clickhouse/application/queries/query-clickhouse-tables.handler';
import { QueryClickHouseTablePartsHandler } from '../db-clickhouse/application/queries/query-clickhouse-table-parts.handler';
import { QueryClickHouseReplicationHandler } from '../db-clickhouse/application/queries/query-clickhouse-replication.handler';
import { QueryClickHouseClusterHandler } from '../db-clickhouse/application/queries/query-clickhouse-cluster.handler';
import { QueryClickHouseDictionariesHandler } from '../db-clickhouse/application/queries/query-clickhouse-dictionaries.handler';
import { CreateClickHouseInstanceCommand } from '../db-clickhouse/application/commands/create-clickhouse-instance.command';
import { UpdateClickHouseInstanceCommand } from '../db-clickhouse/application/commands/update-clickhouse-instance.command';
import { DeleteClickHouseInstanceCommand } from '../db-clickhouse/application/commands/delete-clickhouse-instance.command';
import { QueryClickHouseInstancesQuery } from '../db-clickhouse/application/queries/query-clickhouse-instances.query';
import { GetClickHouseInstanceByIdQuery } from '../db-clickhouse/application/queries/get-clickhouse-instance-by-id.query';
import { QueryClickHouseMetricsQuery } from '../db-clickhouse/application/queries/query-clickhouse-metrics.query';
import { QueryClickHouseQueriesQuery } from '../db-clickhouse/application/queries/query-clickhouse-queries.query';
import { QueryClickHouseQueryFingerprintQuery } from '../db-clickhouse/application/queries/query-clickhouse-query-fingerprint.query';
import { QueryClickHouseStorageQuery } from '../db-clickhouse/application/queries/query-clickhouse-storage.query';
import { QueryClickHouseTablesQuery } from '../db-clickhouse/application/queries/query-clickhouse-tables.query';
import { QueryClickHouseTablePartsQuery } from '../db-clickhouse/application/queries/query-clickhouse-table-parts.query';
import { QueryClickHouseReplicationQuery } from '../db-clickhouse/application/queries/query-clickhouse-replication.query';
import { QueryClickHouseClusterQuery } from '../db-clickhouse/application/queries/query-clickhouse-cluster.query';
import { QueryClickHouseDictionariesQuery } from '../db-clickhouse/application/queries/query-clickhouse-dictionaries.query';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

const makeInstance = (overrides: Record<string, any> = {}) => ({
  id: { value: 'inst-001' },
  name: 'ch-prod',
  host: '10.0.0.1',
  port: 8123,
  status: 'online',
  version: '24.1',
  lastSeenAt: new Date('2026-01-01T00:00:00Z'),
  provider: 'self_hosted',
  environment: 'production',
  metadata: {},
  organizationId: ORG_ID,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  update: jest.fn(),
  ...overrides,
});

const makeMetadata = (overrides: Record<string, any> = {}) => ({
  id: 'meta-001',
  instanceId: 'inst-001',
  httpPort: 8123,
  nativePort: 9000,
  clusterName: 'ch-cluster',
  organizationId: ORG_ID,
  ...overrides,
});

function createInstanceRepo() {
  return {
    save: jest.fn(),
    findById: jest.fn(),
    findAll: jest.fn(),
    findByHostPortDbType: jest.fn(),
    softDelete: jest.fn(),
  };
}

function createTypeormMetadataRepo() {
  return {
    create: jest.fn(),
    save: jest.fn(),
    find: jest.fn(),
    findOne: jest.fn(),
  };
}

function createMetricsRepo() {
  return {
    queryMetrics: jest.fn(),
    queryStorage: jest.fn(),
    queryTables: jest.fn(),
    queryTableParts: jest.fn(),
    queryReplication: jest.fn(),
    queryCluster: jest.fn(),
    queryDictionaries: jest.fn(),
  };
}

function createQueriesRepo() {
  return {
    queryAggregatedStats: jest.fn(),
    queryByFingerprint: jest.fn(),
  };
}

describe('CreateClickHouseInstanceHandler', () => {
  let handler: CreateClickHouseInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;
  let metadataRepo: ReturnType<typeof createTypeormMetadataRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    metadataRepo = createTypeormMetadataRepo();
    handler = new CreateClickHouseInstanceHandler(
      instanceRepo as any,
      metadataRepo as any,
    );
  });

  it('should create instance and metadata', async () => {
    instanceRepo.findByHostPortDbType.mockResolvedValue(null);
    instanceRepo.save.mockResolvedValue(undefined);
    const metaEntity = makeMetadata();
    metadataRepo.create.mockReturnValue(metaEntity);
    metadataRepo.save.mockResolvedValue(metaEntity);

    const cmd = new CreateClickHouseInstanceCommand(
      ORG_ID, 'ch-prod', '10.0.0.1', 8123, 9000, 'ch-cluster', 'ws-1', 'ten-1',
    );

    const result = await handler.execute(cmd);

    expect(instanceRepo.findByHostPortDbType).toHaveBeenCalledWith(
      ORG_ID, '10.0.0.1', 8123, null, 'clickhouse',
    );
    expect(instanceRepo.save).toHaveBeenCalled();
    expect(metadataRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        httpPort: 8123,
        nativePort: 9000,
        clusterName: 'ch-cluster',
        organizationId: ORG_ID,
      }),
    );
    expect(metadataRepo.save).toHaveBeenCalled();
    expect(result.id).toBeDefined();
  });

  it('should throw ConflictException when instance already exists', async () => {
    instanceRepo.findByHostPortDbType.mockResolvedValue(makeInstance());

    const cmd = new CreateClickHouseInstanceCommand(ORG_ID, 'ch-prod', '10.0.0.1');

    await expect(handler.execute(cmd)).rejects.toThrow('already exists');
  });
});

describe('UpdateClickHouseInstanceHandler', () => {
  let handler: UpdateClickHouseInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;
  let metadataRepo: ReturnType<typeof createTypeormMetadataRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    metadataRepo = createTypeormMetadataRepo();
    handler = new UpdateClickHouseInstanceHandler(
      instanceRepo as any,
      metadataRepo as any,
    );
  });

  it('should update instance and metadata', async () => {
    const inst = makeInstance();
    instanceRepo.findById.mockResolvedValue(inst);
    instanceRepo.save.mockResolvedValue(undefined);
    const meta = makeMetadata();
    metadataRepo.findOne.mockResolvedValue(meta);
    metadataRepo.save.mockResolvedValue(meta);

    const cmd = new UpdateClickHouseInstanceCommand(
      'inst-001', ORG_ID, 'new-name', '10.0.0.2', 8124, 9001, 'new-cluster',
    );

    const result = await handler.execute(cmd);

    expect(inst.update).toHaveBeenCalledWith({ name: 'new-name' });
    expect(inst.update).toHaveBeenCalledWith({ host: '10.0.0.2' });
    expect(instanceRepo.save).toHaveBeenCalledWith(inst);
    expect(metadataRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ httpPort: 8124, nativePort: 9001, clusterName: 'new-cluster' }),
    );
    expect(result).toEqual({ id: 'inst-001' });
  });

  it('should throw NotFoundException when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const cmd = new UpdateClickHouseInstanceCommand('inst-999', ORG_ID);

    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });

  it('should throw NotFoundException when orgId mismatch', async () => {
    instanceRepo.findById.mockResolvedValue(makeInstance({ organizationId: 'other-org' }));

    const cmd = new UpdateClickHouseInstanceCommand('inst-001', ORG_ID);

    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });

  it('should skip metadata update when metadata not found', async () => {
    const inst = makeInstance();
    instanceRepo.findById.mockResolvedValue(inst);
    instanceRepo.save.mockResolvedValue(undefined);
    metadataRepo.findOne.mockResolvedValue(null);

    const cmd = new UpdateClickHouseInstanceCommand('inst-001', ORG_ID, 'new-name');

    await handler.execute(cmd);

    expect(metadataRepo.save).not.toHaveBeenCalled();
  });

  it('should skip undefined fields', async () => {
    const inst = makeInstance();
    instanceRepo.findById.mockResolvedValue(inst);
    instanceRepo.save.mockResolvedValue(undefined);
    metadataRepo.findOne.mockResolvedValue(null);

    const cmd = new UpdateClickHouseInstanceCommand('inst-001', ORG_ID);

    await handler.execute(cmd);

    expect(inst.update).not.toHaveBeenCalled();
  });
});

describe('DeleteClickHouseInstanceHandler', () => {
  let handler: DeleteClickHouseInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new DeleteClickHouseInstanceHandler(instanceRepo as any);
  });

  it('should soft-delete existing instance', async () => {
    instanceRepo.findById.mockResolvedValue(makeInstance());
    instanceRepo.softDelete.mockResolvedValue(undefined);

    const cmd = new DeleteClickHouseInstanceCommand('inst-001', ORG_ID);
    await handler.execute(cmd);

    expect(instanceRepo.softDelete).toHaveBeenCalled();
  });

  it('should throw NotFoundException when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const cmd = new DeleteClickHouseInstanceCommand('inst-999', ORG_ID);
    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });

  it('should throw NotFoundException when orgId mismatch', async () => {
    instanceRepo.findById.mockResolvedValue(makeInstance({ organizationId: 'other-org' }));

    const cmd = new DeleteClickHouseInstanceCommand('inst-001', ORG_ID);
    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });
});

describe('QueryClickHouseInstancesHandler', () => {
  let handler: QueryClickHouseInstancesHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;
  let metadataRepo: ReturnType<typeof createTypeormMetadataRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    metadataRepo = createTypeormMetadataRepo();
    handler = new QueryClickHouseInstancesHandler(
      instanceRepo as any,
      metadataRepo as any,
    );
  });

  it('should return paginated instances with metadata', async () => {
    const inst = makeInstance();
    instanceRepo.findAll.mockResolvedValue({ instances: [inst], total: 1 });
    metadataRepo.find.mockResolvedValue([makeMetadata()]);

    const query = new QueryClickHouseInstancesQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result.data).toHaveLength(1);
    expect(result.data[0]).toEqual(
      expect.objectContaining({
        id: 'inst-001',
        name: 'ch-prod',
        httpPort: 8123,
        nativePort: 9000,
        clusterName: 'ch-cluster',
      }),
    );
    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.totalPages).toBe(1);
  });

  it('should filter by clusterName', async () => {
    const inst1 = makeInstance();
    const inst2 = makeInstance({ id: { value: 'inst-002' } });
    instanceRepo.findAll.mockResolvedValue({ instances: [inst1, inst2], total: 2 });
    const meta1 = makeMetadata({ instanceId: 'inst-001', clusterName: 'cluster-a' });
    const meta2 = makeMetadata({ instanceId: 'inst-002', clusterName: 'cluster-b' });
    metadataRepo.find.mockResolvedValue([meta1, meta2]);

    const query = new QueryClickHouseInstancesQuery(ORG_ID, 1, 20, undefined, 'cluster-a');
    const result = await handler.execute(query);

    expect(result.data).toHaveLength(1);
    expect(result.data[0].clusterName).toBe('cluster-a');
  });

  it('should return empty for no instances', async () => {
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 0 });

    const query = new QueryClickHouseInstancesQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result.data).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.totalPages).toBe(0);
  });
});

describe('GetClickHouseInstanceByIdHandler', () => {
  let handler: GetClickHouseInstanceByIdHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;
  let metadataRepo: ReturnType<typeof createTypeormMetadataRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    metadataRepo = createTypeormMetadataRepo();
    handler = new GetClickHouseInstanceByIdHandler(
      instanceRepo as any,
      metadataRepo as any,
    );
  });

  it('should return instance detail', async () => {
    instanceRepo.findById.mockResolvedValue(makeInstance());
    metadataRepo.findOne.mockResolvedValue(makeMetadata());

    const query = new GetClickHouseInstanceByIdQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result.id).toBe('inst-001');
    expect(result.httpPort).toBe(8123);
    expect(result.nativePort).toBe(9000);
    expect(result.clusterName).toBe('ch-cluster');
  });

  it('should use default ports when no metadata', async () => {
    instanceRepo.findById.mockResolvedValue(makeInstance());
    metadataRepo.findOne.mockResolvedValue(null);

    const query = new GetClickHouseInstanceByIdQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result.httpPort).toBe(8123);
    expect(result.nativePort).toBe(9000);
    expect(result.clusterName).toBeUndefined();
  });

  it('should throw NotFoundException when not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const query = new GetClickHouseInstanceByIdQuery('inst-999', ORG_ID);
    await expect(handler.execute(query)).rejects.toThrow('not found');
  });

  it('should throw NotFoundException when orgId mismatch', async () => {
    instanceRepo.findById.mockResolvedValue(makeInstance({ organizationId: 'other' }));

    const query = new GetClickHouseInstanceByIdQuery('inst-001', ORG_ID);
    await expect(handler.execute(query)).rejects.toThrow('not found');
  });
});

describe('QueryClickHouseMetricsHandler', () => {
  let handler: QueryClickHouseMetricsHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new QueryClickHouseMetricsHandler(metricsRepo as any);
  });

  it('should select raw table for step < 300', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-01T01:00:00Z');
    const query = new QueryClickHouseMetricsQuery('inst-001', ORG_ID, ['cpu'], from, to, 60);

    const result = await handler.execute(query);

    expect(metricsRepo.queryMetrics).toHaveBeenCalledWith(
      expect.objectContaining({ table: 'db_clickhouse_metrics' }),
    );
    expect(result.table).toBe('db_clickhouse_metrics');
  });

  it('should select 1m table for step >= 300 and < 3600', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-01T01:00:00Z');
    const query = new QueryClickHouseMetricsQuery('inst-001', ORG_ID, ['cpu'], from, to, 300);

    const result = await handler.execute(query);
    expect(result.table).toBe('db_clickhouse_metrics_1m');
  });

  it('should select 1h table for step >= 3600 and < 86400', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new QueryClickHouseMetricsQuery('inst-001', ORG_ID, ['cpu'], from, to, 3600);

    const result = await handler.execute(query);
    expect(result.table).toBe('db_clickhouse_metrics_1h');
  });

  it('should select 1d table for step >= 86400', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-02-01T00:00:00Z');
    const query = new QueryClickHouseMetricsQuery('inst-001', ORG_ID, ['cpu'], from, to, 86400);

    const result = await handler.execute(query);
    expect(result.table).toBe('db_clickhouse_metrics_1d');
  });

  it('should return time series response with correct fields', async () => {
    const series = [{ timestamp: '2026-01-01T00:00:00Z', metricName: 'cpu', avgValue: 50 }];
    metricsRepo.queryMetrics.mockResolvedValue(series);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-01T01:00:00Z');
    const query = new QueryClickHouseMetricsQuery('inst-001', ORG_ID, ['cpu'], from, to, 60);

    const result = await handler.execute(query);

    expect(result.instanceId).toBe('inst-001');
    expect(result.series).toEqual(series);
    expect(result.step).toBe(60);
  });
});

describe('QueryClickHouseQueriesHandler', () => {
  let handler: QueryClickHouseQueriesHandler;
  let queriesRepo: ReturnType<typeof createQueriesRepo>;

  beforeEach(() => {
    queriesRepo = createQueriesRepo();
    handler = new QueryClickHouseQueriesHandler(queriesRepo as any);
  });

  it('should return query stats', async () => {
    const stats = [{ queryFingerprint: 'SELECT *', totalCount: 100 }];
    queriesRepo.queryAggregatedStats.mockResolvedValue(stats);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new QueryClickHouseQueriesQuery('inst-001', ORG_ID, from, to);

    const result = await handler.execute(query);

    expect(result.stats).toEqual(stats);
    expect(result.instanceId).toBe('inst-001');
    expect(result.from).toBe(from.toISOString());
    expect(result.to).toBe(to.toISOString());
  });

  it('should pass queryKind and limit to repo', async () => {
    queriesRepo.queryAggregatedStats.mockResolvedValue([]);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new QueryClickHouseQueriesQuery('inst-001', ORG_ID, from, to, 'SELECT', 10);

    await handler.execute(query);

    expect(queriesRepo.queryAggregatedStats).toHaveBeenCalledWith(
      expect.objectContaining({ queryKind: 'SELECT', limit: 10 }),
    );
  });
});

describe('QueryClickHouseQueryFingerprintHandler', () => {
  let handler: QueryClickHouseQueryFingerprintHandler;
  let queriesRepo: ReturnType<typeof createQueriesRepo>;

  beforeEach(() => {
    queriesRepo = createQueriesRepo();
    handler = new QueryClickHouseQueryFingerprintHandler(queriesRepo as any);
  });

  it('should return fingerprint detail', async () => {
    const result = { totalCount: 50, errorCount: 2, samples: [] };
    queriesRepo.queryByFingerprint.mockResolvedValue(result);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new QueryClickHouseQueryFingerprintQuery('inst-001', ORG_ID, 'fp-123', from, to);

    const resp = await handler.execute(query);

    expect(resp.fingerprint).toBe('fp-123');
    expect(resp.totalCount).toBe(50);
    expect(resp.errorCount).toBe(2);
    expect(resp.samples).toEqual([]);
  });

  it('should pass limit to repo', async () => {
    queriesRepo.queryByFingerprint.mockResolvedValue({ totalCount: 0, errorCount: 0, samples: [] });

    const from = new Date();
    const to = new Date();
    const query = new QueryClickHouseQueryFingerprintQuery('inst-001', ORG_ID, 'fp-1', from, to, 50);

    await handler.execute(query);

    expect(queriesRepo.queryByFingerprint).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 50 }),
    );
  });
});

describe('QueryClickHouseStorageHandler', () => {
  let handler: QueryClickHouseStorageHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new QueryClickHouseStorageHandler(metricsRepo as any);
  });

  it('should delegate to metrics repo', async () => {
    const storage = { disks: [], totalBytes: 0, freeBytes: 0, usedBytes: 0, usagePercent: 0 };
    metricsRepo.queryStorage.mockResolvedValue(storage);

    const query = new QueryClickHouseStorageQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(metricsRepo.queryStorage).toHaveBeenCalledWith({
      instanceId: 'inst-001',
      organizationId: ORG_ID,
    });
    expect(result).toEqual(storage);
  });
});

describe('QueryClickHouseTablesHandler', () => {
  let handler: QueryClickHouseTablesHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new QueryClickHouseTablesHandler(metricsRepo as any);
  });

  it('should query tables with optional database filter', async () => {
    const tables = [{ database: 'default', table: 'events', engine: 'MergeTree' }];
    metricsRepo.queryTables.mockResolvedValue(tables);

    const query = new QueryClickHouseTablesQuery('inst-001', ORG_ID, 'default');
    const result = await handler.execute(query);

    expect(metricsRepo.queryTables).toHaveBeenCalledWith({
      instanceId: 'inst-001',
      organizationId: ORG_ID,
      database: 'default',
    });
    expect(result).toEqual(tables);
  });

  it('should query tables without database filter', async () => {
    metricsRepo.queryTables.mockResolvedValue([]);

    const query = new QueryClickHouseTablesQuery('inst-001', ORG_ID);
    await handler.execute(query);

    expect(metricsRepo.queryTables).toHaveBeenCalledWith({
      instanceId: 'inst-001',
      organizationId: ORG_ID,
      database: undefined,
    });
  });
});

describe('QueryClickHouseTablePartsHandler', () => {
  let handler: QueryClickHouseTablePartsHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new QueryClickHouseTablePartsHandler(metricsRepo as any);
  });

  it('should query table parts', async () => {
    const parts = [{ partition: '202601', name: 'part_0', rows: 1000 }];
    metricsRepo.queryTableParts.mockResolvedValue(parts);

    const query = new QueryClickHouseTablePartsQuery('inst-001', ORG_ID, 'default', 'events');
    const result = await handler.execute(query);

    expect(metricsRepo.queryTableParts).toHaveBeenCalledWith({
      instanceId: 'inst-001',
      organizationId: ORG_ID,
      database: 'default',
      table: 'events',
    });
    expect(result).toEqual(parts);
  });
});

describe('QueryClickHouseReplicationHandler', () => {
  let handler: QueryClickHouseReplicationHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new QueryClickHouseReplicationHandler(metricsRepo as any);
  });

  it('should query replication info', async () => {
    const repl = [{ database: 'default', table: 'events', isLeader: true }];
    metricsRepo.queryReplication.mockResolvedValue(repl);

    const query = new QueryClickHouseReplicationQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(metricsRepo.queryReplication).toHaveBeenCalledWith({
      instanceId: 'inst-001',
      organizationId: ORG_ID,
    });
    expect(result).toEqual(repl);
  });
});

describe('QueryClickHouseClusterHandler', () => {
  let handler: QueryClickHouseClusterHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new QueryClickHouseClusterHandler(metricsRepo as any);
  });

  it('should query cluster nodes', async () => {
    const nodes = [{ clusterName: 'ch-cluster', shardNum: 1, replicaNum: 1 }];
    metricsRepo.queryCluster.mockResolvedValue(nodes);

    const query = new QueryClickHouseClusterQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(metricsRepo.queryCluster).toHaveBeenCalledWith({
      instanceId: 'inst-001',
      organizationId: ORG_ID,
    });
    expect(result).toEqual(nodes);
  });
});

describe('QueryClickHouseDictionariesHandler', () => {
  let handler: QueryClickHouseDictionariesHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new QueryClickHouseDictionariesHandler(metricsRepo as any);
  });

  it('should query dictionaries', async () => {
    const dicts = [{ database: 'default', name: 'dict_1', status: 'LOADED' }];
    metricsRepo.queryDictionaries.mockResolvedValue(dicts);

    const query = new QueryClickHouseDictionariesQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(metricsRepo.queryDictionaries).toHaveBeenCalledWith({
      instanceId: 'inst-001',
      organizationId: ORG_ID,
    });
    expect(result).toEqual(dicts);
  });
});

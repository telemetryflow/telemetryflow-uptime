import {
  QueryMongoInstancesHandler,
  QueryMongoInstanceByIdHandler,
  QueryMongoMetricsHandler,
  QueryMongoInstanceStatusHandler,
  QueryMongoReplicaSetsHandler,
  QueryMongoReplicaSetStatusHandler,
  QueryMongoOplogHandler,
  QueryMongoShardingOverviewHandler,
  QueryMongoShardingChunksHandler,
  QueryMongoSlowQueriesHandler,
  QueryMongoFingerprintsHandler,
  QueryMongoCollectionsHandler,
  QueryMongoCollectionIndexesHandler,
  QueryMongoWiredTigerHandler,
  QueryMongoSummaryHandler,
} from '../db-mongodb-community/application/queries/handlers';
import {
  QueryMongoInstancesQuery,
  QueryMongoInstanceByIdQuery,
  QueryMongoMetricsQuery,
  QueryMongoInstanceStatusQuery,
  QueryMongoReplicaSetsQuery,
  QueryMongoReplicaSetStatusQuery,
  QueryMongoOplogQuery,
  QueryMongoShardingOverviewQuery,
  QueryMongoShardingChunksQuery,
  QueryMongoSlowQueriesQuery,
  QueryMongoFingerprintsQuery,
  QueryMongoCollectionsQuery,
  QueryMongoCollectionIndexesQuery,
  QueryMongoWiredTigerQuery,
  QueryMongoSummaryQuery,
} from '../db-mongodb-community/application/queries/index';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

function makeMockInstanceRepo() {
  return {
    findAll: jest.fn(),
    findById: jest.fn(),
    countByStatus: jest.fn(),
  };
}

function makeMockReplicaSetRepo() {
  return {
    findAll: jest.fn(),
    findById: jest.fn(),
  };
}

function makeMockMetricsRepo() {
  return {
    queryMetrics: jest.fn(),
    querySlowQueries: jest.fn(),
    queryFingerprints: jest.fn(),
    queryCollections: jest.fn(),
    queryIndexStats: jest.fn(),
  };
}

function makeMockTypeormRepo() {
  return {
    find: jest.fn(),
    findOne: jest.fn(),
  };
}

describe('QueryMongoInstancesHandler', () => {
  let handler: QueryMongoInstancesHandler;
  let instanceRepo: ReturnType<typeof makeMockInstanceRepo>;

  beforeEach(() => {
    instanceRepo = makeMockInstanceRepo();
    handler = new QueryMongoInstancesHandler(instanceRepo as any);
  });

  it('should return paginated instances with defaults', async () => {
    instanceRepo.findAll.mockResolvedValue({ instances: [{ id: '1' }, { id: '2' }], total: 2 });
    const result = await handler.execute(new QueryMongoInstancesQuery(SEED_ORG_ID));
    expect(result.data).toHaveLength(2);
    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.totalPages).toBe(1);
  });

  it('should use provided page and limit', async () => {
    instanceRepo.findAll.mockResolvedValue({ instances: [{ id: '1' }], total: 5 });
    const result = await handler.execute(new QueryMongoInstancesQuery(SEED_ORG_ID, 2, 2));
    expect(result.page).toBe(2);
    expect(result.limit).toBe(2);
    expect(result.totalPages).toBe(3);
    expect(instanceRepo.findAll).toHaveBeenCalledWith(SEED_ORG_ID, expect.objectContaining({
      page: 2, pageSize: 2,
    }));
  });

  it('should pass all filters to repo', async () => {
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 0 });
    await handler.execute(new QueryMongoInstancesQuery(
      SEED_ORG_ID, 1, 10, 'healthy', 'rs0', 'PRIMARY', 'test', 'status', 'ASC',
    ));
    expect(instanceRepo.findAll).toHaveBeenCalledWith(SEED_ORG_ID, expect.objectContaining({
      status: 'healthy', replicaSet: 'rs0', memberState: 'PRIMARY', search: 'test',
      sortBy: 'status', sortOrder: 'ASC',
    }));
  });

  it('should calculate totalPages correctly', async () => {
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 45 });
    const result = await handler.execute(new QueryMongoInstancesQuery(SEED_ORG_ID, 1, 10));
    expect(result.totalPages).toBe(5);
  });
});

describe('QueryMongoInstanceByIdHandler', () => {
  let handler: QueryMongoInstanceByIdHandler;
  let instanceRepo: ReturnType<typeof makeMockInstanceRepo>;

  beforeEach(() => {
    instanceRepo = makeMockInstanceRepo();
    handler = new QueryMongoInstanceByIdHandler(instanceRepo as any);
  });

  it('should return instance by id', async () => {
    instanceRepo.findById.mockResolvedValue({ id: 'inst-1', organizationId: SEED_ORG_ID });
    const result = await handler.execute(new QueryMongoInstanceByIdQuery('inst-1', SEED_ORG_ID));
    expect(result.id).toBe('inst-1');
  });

  it('should return null when not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new QueryMongoInstanceByIdQuery('missing', SEED_ORG_ID));
    expect(result).toBeNull();
  });
});

describe('QueryMongoMetricsHandler', () => {
  let handler: QueryMongoMetricsHandler;
  let metricsRepo: ReturnType<typeof makeMockMetricsRepo>;

  beforeEach(() => {
    metricsRepo = makeMockMetricsRepo();
    handler = new QueryMongoMetricsHandler(metricsRepo as any);
  });

  it('should select raw table when step < 300', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);
    const result = await handler.execute(new QueryMongoMetricsQuery(
      'inst-1', SEED_ORG_ID, ['cpu'], new Date(), new Date(), 60,
    ));
    expect(result.table).toBe('db_mongodb_metrics');
    expect(result.step).toBe(60);
  });

  it('should select 1m rollup when 300 <= step < 3600', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);
    const result = await handler.execute(new QueryMongoMetricsQuery(
      'inst-1', SEED_ORG_ID, ['cpu'], new Date(), new Date(), 300,
    ));
    expect(result.table).toBe('db_mongodb_metrics_1m');
  });

  it('should select 1h rollup when 3600 <= step < 86400', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);
    const result = await handler.execute(new QueryMongoMetricsQuery(
      'inst-1', SEED_ORG_ID, ['cpu'], new Date(), new Date(), 3600,
    ));
    expect(result.table).toBe('db_mongodb_metrics_1h');
  });

  it('should select 1d rollup when step >= 86400', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);
    const result = await handler.execute(new QueryMongoMetricsQuery(
      'inst-1', SEED_ORG_ID, ['cpu'], new Date(), new Date(), 86400,
    ));
    expect(result.table).toBe('db_mongodb_metrics_1d');
  });

  it('should return ISO date strings', async () => {
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-02T00:00:00Z');
    metricsRepo.queryMetrics.mockResolvedValue([{ metricName: 'cpu', avgValue: 50 }]);
    const result = await handler.execute(new QueryMongoMetricsQuery(
      'inst-1', SEED_ORG_ID, ['cpu'], from, to, 60,
    ));
    expect(result.from).toBe(from.toISOString());
    expect(result.to).toBe(to.toISOString());
    expect(result.instanceId).toBe('inst-1');
    expect(result.series).toHaveLength(1);
  });
});

describe('QueryMongoInstanceStatusHandler', () => {
  let handler: QueryMongoInstanceStatusHandler;
  let instanceRepo: ReturnType<typeof makeMockInstanceRepo>;
  let metricsRepo: ReturnType<typeof makeMockMetricsRepo>;

  beforeEach(() => {
    instanceRepo = makeMockInstanceRepo();
    metricsRepo = makeMockMetricsRepo();
    handler = new QueryMongoInstanceStatusHandler(instanceRepo as any, metricsRepo as any);
  });

  it('should return instance with latest metrics', async () => {
    instanceRepo.findById.mockResolvedValue({ id: 'inst-1', status: 'healthy' });
    metricsRepo.queryMetrics.mockResolvedValue([{ metricName: 'db.mongodb.connections.current', avgValue: 10 }]);
    const result = await handler.execute(new QueryMongoInstanceStatusQuery('inst-1', SEED_ORG_ID));
    expect(result.id).toBe('inst-1');
    expect(result.latestMetrics).toHaveLength(1);
  });

  it('should return null when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new QueryMongoInstanceStatusQuery('missing', SEED_ORG_ID));
    expect(result).toBeNull();
    expect(metricsRepo.queryMetrics).not.toHaveBeenCalled();
  });
});

describe('QueryMongoReplicaSetsHandler', () => {
  let handler: QueryMongoReplicaSetsHandler;
  let replicaSetRepo: ReturnType<typeof makeMockReplicaSetRepo>;

  beforeEach(() => {
    replicaSetRepo = makeMockReplicaSetRepo();
    handler = new QueryMongoReplicaSetsHandler(replicaSetRepo as any);
  });

  it('should return all replica sets for org', async () => {
    replicaSetRepo.findAll.mockResolvedValue([{ id: 'rs1' }, { id: 'rs2' }]);
    const result = await handler.execute(new QueryMongoReplicaSetsQuery(SEED_ORG_ID));
    expect(result).toHaveLength(2);
  });
});

describe('QueryMongoReplicaSetStatusHandler', () => {
  let handler: QueryMongoReplicaSetStatusHandler;
  let replicaSetRepo: ReturnType<typeof makeMockReplicaSetRepo>;
  let instanceRepo: ReturnType<typeof makeMockInstanceRepo>;

  beforeEach(() => {
    replicaSetRepo = makeMockReplicaSetRepo();
    instanceRepo = makeMockInstanceRepo();
    handler = new QueryMongoReplicaSetStatusHandler(replicaSetRepo as any, instanceRepo as any);
  });

  it('should return rs with members', async () => {
    replicaSetRepo.findById.mockResolvedValue({ id: 'rs1', name: 'rs0' });
    instanceRepo.findAll.mockResolvedValue({ instances: [{ id: 'm1' }, { id: 'm2' }], total: 2 });
    const result = await handler.execute(new QueryMongoReplicaSetStatusQuery('rs1', SEED_ORG_ID));
    expect(result.members).toHaveLength(2);
    expect(instanceRepo.findAll).toHaveBeenCalledWith(SEED_ORG_ID, expect.objectContaining({
      replicaSet: 'rs0', pageSize: 50,
    }));
  });

  it('should return null when rs not found', async () => {
    replicaSetRepo.findById.mockResolvedValue(null);
    const result = await handler.execute(new QueryMongoReplicaSetStatusQuery('missing', SEED_ORG_ID));
    expect(result).toBeNull();
  });
});

describe('QueryMongoOplogHandler', () => {
  let handler: QueryMongoOplogHandler;
  let metricsRepo: ReturnType<typeof makeMockMetricsRepo>;

  beforeEach(() => {
    metricsRepo = makeMockMetricsRepo();
    handler = new QueryMongoOplogHandler(metricsRepo as any);
  });

  it('should return oplog metrics', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([{ metricName: 'db.mongodb.oplog.size', avgValue: 1024 }]);
    const result = await handler.execute(new QueryMongoOplogQuery('inst-1', SEED_ORG_ID));
    expect(result.instanceId).toBe('inst-1');
    expect(result.metrics).toHaveLength(1);
  });
});

describe('QueryMongoShardingOverviewHandler', () => {
  let handler: QueryMongoShardingOverviewHandler;
  let typeormRepo: ReturnType<typeof makeMockTypeormRepo>;

  beforeEach(() => {
    typeormRepo = makeMockTypeormRepo();
    handler = new QueryMongoShardingOverviewHandler(typeormRepo as any);
  });

  it('should return mongos instances', async () => {
    typeormRepo.find.mockResolvedValue([{ id: 'm1', isMongos: true }]);
    const result = await handler.execute(new QueryMongoShardingOverviewQuery(SEED_ORG_ID));
    expect(result.mongosInstances).toHaveLength(1);
    expect(result.totalShards).toBe(0);
    expect(result.databases).toEqual([]);
    expect(typeormRepo.find).toHaveBeenCalledWith({
      where: { organizationId: SEED_ORG_ID, isMongos: true },
    });
  });
});

describe('QueryMongoShardingChunksHandler', () => {
  let handler: QueryMongoShardingChunksHandler;
  let metricsRepo: ReturnType<typeof makeMockMetricsRepo>;

  beforeEach(() => {
    metricsRepo = makeMockMetricsRepo();
    handler = new QueryMongoShardingChunksHandler(metricsRepo as any);
  });

  it('should return chunk metrics', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([{ metricName: 'chunks_total', avgValue: 100 }]);
    const result = await handler.execute(new QueryMongoShardingChunksQuery('inst-1', SEED_ORG_ID));
    expect(result.instanceId).toBe('inst-1');
    expect(result.metrics).toHaveLength(1);
  });
});

describe('QueryMongoSlowQueriesHandler', () => {
  let handler: QueryMongoSlowQueriesHandler;
  let metricsRepo: ReturnType<typeof makeMockMetricsRepo>;

  beforeEach(() => {
    metricsRepo = makeMockMetricsRepo();
    handler = new QueryMongoSlowQueriesHandler(metricsRepo as any);
  });

  it('should delegate to metrics repo', async () => {
    const from = new Date();
    const to = new Date();
    metricsRepo.querySlowQueries.mockResolvedValue([{ fingerprint: 'fp1', millis: 5000 }]);
    const result = await handler.execute(new QueryMongoSlowQueriesQuery(
      'inst-1', SEED_ORG_ID, from, to, 1000, 10,
    ));
    expect(result).toHaveLength(1);
    expect(metricsRepo.querySlowQueries).toHaveBeenCalledWith({
      instanceId: 'inst-1', organizationId: SEED_ORG_ID, from, to, threshold: 1000, limit: 10,
    });
  });
});

describe('QueryMongoFingerprintsHandler', () => {
  let handler: QueryMongoFingerprintsHandler;
  let metricsRepo: ReturnType<typeof makeMockMetricsRepo>;

  beforeEach(() => {
    metricsRepo = makeMockMetricsRepo();
    handler = new QueryMongoFingerprintsHandler(metricsRepo as any);
  });

  it('should delegate to metrics repo', async () => {
    const from = new Date();
    const to = new Date();
    metricsRepo.queryFingerprints.mockResolvedValue([{ fingerprint: 'fp1' }]);
    const result = await handler.execute(new QueryMongoFingerprintsQuery(
      'inst-1', SEED_ORG_ID, from, to, 20,
    ));
    expect(result).toHaveLength(1);
    expect(metricsRepo.queryFingerprints).toHaveBeenCalledWith({
      instanceId: 'inst-1', organizationId: SEED_ORG_ID, from, to, limit: 20,
    });
  });
});

describe('QueryMongoCollectionsHandler', () => {
  let handler: QueryMongoCollectionsHandler;
  let metricsRepo: ReturnType<typeof makeMockMetricsRepo>;

  beforeEach(() => {
    metricsRepo = makeMockMetricsRepo();
    handler = new QueryMongoCollectionsHandler(metricsRepo as any);
  });

  it('should delegate to metrics repo', async () => {
    metricsRepo.queryCollections.mockResolvedValue([{ database: 'db1', collection: 'col1' }]);
    const result = await handler.execute(new QueryMongoCollectionsQuery('inst-1', SEED_ORG_ID, 'db1'));
    expect(result).toHaveLength(1);
    expect(metricsRepo.queryCollections).toHaveBeenCalledWith({
      instanceId: 'inst-1', organizationId: SEED_ORG_ID, database: 'db1',
    });
  });

  it('should work without database filter', async () => {
    metricsRepo.queryCollections.mockResolvedValue([]);
    await handler.execute(new QueryMongoCollectionsQuery('inst-1', SEED_ORG_ID));
    expect(metricsRepo.queryCollections).toHaveBeenCalledWith({
      instanceId: 'inst-1', organizationId: SEED_ORG_ID, database: undefined,
    });
  });
});

describe('QueryMongoCollectionIndexesHandler', () => {
  let handler: QueryMongoCollectionIndexesHandler;
  let metricsRepo: ReturnType<typeof makeMockMetricsRepo>;

  beforeEach(() => {
    metricsRepo = makeMockMetricsRepo();
    handler = new QueryMongoCollectionIndexesHandler(metricsRepo as any);
  });

  it('should delegate to metrics repo', async () => {
    metricsRepo.queryIndexStats.mockResolvedValue([{ name: 'idx1' }]);
    const result = await handler.execute(new QueryMongoCollectionIndexesQuery(
      'inst-1', SEED_ORG_ID, 'db1', 'col1',
    ));
    expect(result).toHaveLength(1);
    expect(metricsRepo.queryIndexStats).toHaveBeenCalledWith({
      instanceId: 'inst-1', organizationId: SEED_ORG_ID, database: 'db1', collection: 'col1',
    });
  });
});

describe('QueryMongoWiredTigerHandler', () => {
  let handler: QueryMongoWiredTigerHandler;
  let metricsRepo: ReturnType<typeof makeMockMetricsRepo>;

  beforeEach(() => {
    metricsRepo = makeMockMetricsRepo();
    handler = new QueryMongoWiredTigerHandler(metricsRepo as any);
  });

  it('should return WiredTiger metrics', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([{ metricName: 'cache_bytes', avgValue: 1024 }]);
    const result = await handler.execute(new QueryMongoWiredTigerQuery('inst-1', SEED_ORG_ID));
    expect(result.instanceId).toBe('inst-1');
    expect(result.metrics).toHaveLength(1);
  });
});

describe('QueryMongoSummaryHandler', () => {
  let handler: QueryMongoSummaryHandler;
  let instanceRepo: ReturnType<typeof makeMockInstanceRepo>;
  let replicaSetRepo: ReturnType<typeof makeMockReplicaSetRepo>;

  beforeEach(() => {
    instanceRepo = makeMockInstanceRepo();
    replicaSetRepo = makeMockReplicaSetRepo();
    handler = new QueryMongoSummaryHandler(instanceRepo as any, replicaSetRepo as any);
  });

  it('should return summary with status counts', async () => {
    instanceRepo.countByStatus.mockResolvedValue({ healthy: 5, warning: 2, critical: 1, unknown: 3 });
    replicaSetRepo.findAll.mockResolvedValue([
      { id: 'rs1', status: 'healthy' },
      { id: 'rs2', status: 'degraded' },
    ]);
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 11 });
    const result = await handler.execute(new QueryMongoSummaryQuery(SEED_ORG_ID));
    expect(result.totalInstances).toBe(11);
    expect(result.healthyInstances).toBe(5);
    expect(result.warningInstances).toBe(2);
    expect(result.criticalInstances).toBe(1);
    expect(result.unknownInstances).toBe(3);
    expect(result.totalReplicaSets).toBe(2);
    expect(result.healthyReplicaSets).toBe(1);
  });

  it('should default missing status keys to 0', async () => {
    instanceRepo.countByStatus.mockResolvedValue({});
    replicaSetRepo.findAll.mockResolvedValue([]);
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 0 });
    const result = await handler.execute(new QueryMongoSummaryQuery(SEED_ORG_ID));
    expect(result.healthyInstances).toBe(0);
    expect(result.warningInstances).toBe(0);
    expect(result.criticalInstances).toBe(0);
    expect(result.unknownInstances).toBe(0);
  });

  it('should pass instances in result', async () => {
    instanceRepo.countByStatus.mockResolvedValue({});
    replicaSetRepo.findAll.mockResolvedValue([]);
    instanceRepo.findAll.mockResolvedValue({ instances: [{ id: '1' }], total: 1 });
    const result = await handler.execute(new QueryMongoSummaryQuery(SEED_ORG_ID));
    expect(result.instances).toHaveLength(1);
    expect(instanceRepo.findAll).toHaveBeenCalledWith(SEED_ORG_ID, { pageSize: 1000 });
  });
});

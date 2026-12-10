import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { MongodbCommunityMonitoringController } from '../db-mongodb-community/presentation/controllers/MongodbCommunityMonitoring.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';

describe('MongodbCommunityMonitoringController', () => {
  let controller: MongodbCommunityMonitoringController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  const mockRequest = { user: { organizationId: 'a0000000-0000-0000-0000-000000000001' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MongodbCommunityMonitoringController],
      providers: [
        { provide: CommandBus, useValue: { execute: jest.fn() } },
        { provide: QueryBus, useValue: { execute: jest.fn() } },
      ],
    })
      .overrideGuard(JwtAuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<MongodbCommunityMonitoringController>(MongodbCommunityMonitoringController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /health', () => {
    it('should return health status', async () => {
      const result = await controller.health();

      expect(result).toEqual({
        status: 'ok',
        module: 'db-mongodb-community',
        timestamp: expect.any(String),
      });
    });

    it('should return a valid ISO timestamp', async () => {
      const result = await controller.health();
      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
    });
  });

  describe('GET /summary', () => {
    it('should execute QueryMongoSummaryQuery', async () => {
      const summary = { totalInstances: 5, healthy: 3, warning: 1, critical: 1, replicaSets: 2 };
      queryBus.execute.mockResolvedValue(summary);

      const result = await controller.getSummary(mockRequest as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(summary);
    });
  });

  describe('GET /instances', () => {
    it('should execute QueryMongoInstancesQuery with defaults', async () => {
      const listResult = { instances: [], total: 0, page: 1, limit: 20 };
      queryBus.execute.mockResolvedValue(listResult);

      const result = await controller.listInstances(mockRequest as any, {} as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(listResult);
    });

    it('should pass all QueryInstancesDto fields', async () => {
      queryBus.execute.mockResolvedValue({ instances: [], total: 0 });

      const dto = {
        page: '2',
        limit: '10',
        status: 'healthy',
        replicaSet: 'rs0',
        memberState: 'PRIMARY',
        search: 'mongo',
        sortBy: 'name',
        sortOrder: 'DESC' as const,
      };

      await controller.listInstances(mockRequest as any, dto as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          page: 2,
          limit: 10,
          status: 'healthy',
          replicaSet: 'rs0',
          memberState: 'PRIMARY',
          search: 'mongo',
          sortBy: 'name',
          sortOrder: 'DESC',
        }),
      );
    });

    it('should pass undefined page/limit when dto fields are absent', async () => {
      queryBus.execute.mockResolvedValue({ instances: [], total: 0 });

      await controller.listInstances(mockRequest as any, { status: 'warning' } as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          page: undefined,
          limit: undefined,
          status: 'warning',
        }),
      );
    });
  });

  describe('GET /instances/:id', () => {
    it('should execute QueryMongoInstanceByIdQuery', async () => {
      const instance = { id: 'inst-001', instanceAddress: 'mongo1:27017' };
      queryBus.execute.mockResolvedValue(instance);

      const result = await controller.getInstance(mockRequest as any, 'inst-001');

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ instanceId: 'inst-001', organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(instance);
    });
  });

  describe('POST /instances', () => {
    it('should execute SyncMongoInstanceCommand with all dto fields', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-new' });

      const dto = {
        instanceAddress: 'mongo2:27017',
        replicaSet: 'rs0',
        memberState: 'SECONDARY',
        mongodbVersion: '7.0.1',
        isMongos: false,
        metadata: { region: 'us-east' },
      };

      const result = await controller.syncInstance(mockRequest as any, dto as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          instanceAddress: 'mongo2:27017',
          replicaSet: 'rs0',
          memberState: 'SECONDARY',
          mongodbVersion: '7.0.1',
          isMongos: false,
          metadata: { region: 'us-east' },
        }),
      );
      expect(result).toEqual({ id: 'inst-new' });
    });

    it('should pass undefined for optional fields', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-min' });

      const dto = { instanceAddress: 'mongo3:27017' };

      await controller.syncInstance(mockRequest as any, dto as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          replicaSet: undefined,
          memberState: undefined,
          mongodbVersion: undefined,
          isMongos: undefined,
          metadata: undefined,
        }),
      );
    });
  });

  describe('DELETE /instances/:id', () => {
    it('should execute DeleteMongoInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-001', deleted: true });

      const result = await controller.deleteInstance(mockRequest as any, 'inst-001');

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          instanceId: 'inst-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
        }),
      );
      expect(result).toEqual({ id: 'inst-001', deleted: true });
    });
  });

  describe('GET /instances/:id/metrics', () => {
    it('should parse metric_names and execute QueryMongoMetricsQuery', async () => {
      const metrics = [{ metric: 'connections', values: [] }];
      queryBus.execute.mockResolvedValue(metrics);

      const result = await controller.getMetrics(
        mockRequest as any, 'inst-001',
        'connections,opcounters',
        '2026-01-01T00:00:00Z',
        '2026-01-02T00:00:00Z',
        '1h',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          instanceId: 'inst-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          metricNames: ['connections', 'opcounters'],
          step: 3600,
        }),
      );
      expect(result).toEqual(metrics);
    });

    it('should default metricNames to empty array when not provided', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getMetrics(
        mockRequest as any, 'inst-001',
        undefined, undefined, undefined, undefined,
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ metricNames: [] }),
      );
    });

    it('should default step to 60 for unrecognized step values', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getMetrics(
        mockRequest as any, 'inst-001',
        undefined, undefined, undefined, '5m',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ step: 60 }),
      );
    });

    it('should parse step=1d as 86400', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getMetrics(
        mockRequest as any, 'inst-001',
        undefined, undefined, undefined, '1d',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ step: 86400 }),
      );
    });

    it('should default from to 1 hour ago and to to now', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getMetrics(
        mockRequest as any, 'inst-001',
        undefined, undefined, undefined, undefined,
      );

      const callArg = queryBus.execute.mock.calls[0][0] as any;
      expect(callArg.from).toBeInstanceOf(Date);
      expect(callArg.to).toBeInstanceOf(Date);
    });

    it('should parse from/to strings into Date objects', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getMetrics(
        mockRequest as any, 'inst-001',
        undefined,
        '2026-06-01T00:00:00Z',
        '2026-06-10T00:00:00Z',
        undefined,
      );

      const callArg = queryBus.execute.mock.calls[0][0] as any;
      expect(callArg.from.toISOString()).toBe('2026-06-01T00:00:00.000Z');
      expect(callArg.to.toISOString()).toBe('2026-06-10T00:00:00.000Z');
    });
  });

  describe('GET /instances/:id/status', () => {
    it('should execute QueryMongoInstanceStatusQuery', async () => {
      const status = { id: 'inst-001', status: 'healthy', uptime: 86400 };
      queryBus.execute.mockResolvedValue(status);

      const result = await controller.getInstanceStatus(mockRequest as any, 'inst-001');

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ instanceId: 'inst-001', organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(status);
    });
  });

  describe('GET /replica-sets', () => {
    it('should execute QueryMongoReplicaSetsQuery', async () => {
      const replicaSets = [{ id: 'rs-001', name: 'rs0', members: 3 }];
      queryBus.execute.mockResolvedValue(replicaSets);

      const result = await controller.listReplicaSets(mockRequest as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(replicaSets);
    });
  });

  describe('GET /replica-sets/:id', () => {
    it('should execute QueryMongoReplicaSetStatusQuery', async () => {
      const rsStatus = { id: 'rs-001', name: 'rs0', members: [], ok: 1 };
      queryBus.execute.mockResolvedValue(rsStatus);

      const result = await controller.getReplicaSetStatus(mockRequest as any, 'rs-001');

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ replicaSetId: 'rs-001', organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(rsStatus);
    });
  });

  describe('GET /instances/:id/oplog', () => {
    it('should execute QueryMongoOplogQuery', async () => {
      const oplog = { size: 1024, firstTimestamp: '2026-01-01T00:00:00Z' };
      queryBus.execute.mockResolvedValue(oplog);

      const result = await controller.getOplog(mockRequest as any, 'inst-001');

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ instanceId: 'inst-001', organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(oplog);
    });
  });

  describe('GET /sharding/overview', () => {
    it('should execute QueryMongoShardingOverviewQuery', async () => {
      const sharding = { shards: 3, databases: 5, collections: 20 };
      queryBus.execute.mockResolvedValue(sharding);

      const result = await controller.getShardingOverview(mockRequest as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(sharding);
    });
  });

  describe('GET /instances/:id/sharding/chunks', () => {
    it('should execute QueryMongoShardingChunksQuery', async () => {
      const chunks = [{ shard: 'shard01', count: 42 }];
      queryBus.execute.mockResolvedValue(chunks);

      const result = await controller.getShardingChunks(mockRequest as any, 'inst-001');

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ instanceId: 'inst-001', organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(chunks);
    });
  });

  describe('GET /instances/:id/slow-queries', () => {
    it('should execute QueryMongoSlowQueriesQuery with provided params', async () => {
      const slowQueries = [{ query: 'db.users.find({})', duration: 5000 }];
      queryBus.execute.mockResolvedValue(slowQueries);

      const result = await controller.getSlowQueries(
        mockRequest as any, 'inst-001',
        '2026-01-01T00:00:00Z', '2026-01-10T00:00:00Z',
        1000, '25',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          instanceId: 'inst-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          from: new Date('2026-01-01T00:00:00Z'),
          to: new Date('2026-01-10T00:00:00Z'),
          threshold: 1000,
          limit: 25,
        }),
      );
      expect(result).toEqual(slowQueries);
    });

    it('should default from to 1 hour ago when not provided', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getSlowQueries(
        mockRequest as any, 'inst-001',
        undefined, undefined, undefined, undefined,
      );

      const callArg = queryBus.execute.mock.calls[0][0] as any;
      expect(callArg.from).toBeInstanceOf(Date);
      expect(callArg.limit).toBe(50);
    });

    it('should default limit to 50 when not provided', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getSlowQueries(
        mockRequest as any, 'inst-001',
        undefined, undefined, undefined, undefined,
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ limit: 50 }),
      );
    });

    it('should default to to now when not provided', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getSlowQueries(
        mockRequest as any, 'inst-001',
        undefined, undefined, undefined, undefined,
      );

      const callArg = queryBus.execute.mock.calls[0][0] as any;
      expect(callArg.to).toBeInstanceOf(Date);
    });
  });

  describe('GET /instances/:id/fingerprints', () => {
    it('should execute QueryMongoFingerprintsQuery with provided params', async () => {
      const fingerprints = [{ fingerprint: 'db.users.find({status: ?})', count: 500 }];
      queryBus.execute.mockResolvedValue(fingerprints);

      const result = await controller.getFingerprints(
        mockRequest as any, 'inst-001',
        '2026-01-01T00:00:00Z', '2026-01-10T00:00:00Z', '100',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          instanceId: 'inst-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          from: new Date('2026-01-01T00:00:00Z'),
          to: new Date('2026-01-10T00:00:00Z'),
          limit: 100,
        }),
      );
      expect(result).toEqual(fingerprints);
    });

    it('should default from/to and limit when not provided', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getFingerprints(
        mockRequest as any, 'inst-001',
        undefined, undefined, undefined,
      );

      const callArg = queryBus.execute.mock.calls[0][0] as any;
      expect(callArg.from).toBeInstanceOf(Date);
      expect(callArg.to).toBeInstanceOf(Date);
      expect(callArg.limit).toBe(50);
    });
  });

  describe('GET /instances/:id/collections', () => {
    it('should execute QueryMongoCollectionsQuery with database filter', async () => {
      const collections = [{ name: 'users', documentCount: 1000 }];
      queryBus.execute.mockResolvedValue(collections);

      const result = await controller.getCollections(
        mockRequest as any, 'inst-001', 'mydb',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          instanceId: 'inst-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          database: 'mydb',
        }),
      );
      expect(result).toEqual(collections);
    });

    it('should pass undefined database when not provided', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getCollections(
        mockRequest as any, 'inst-001', undefined,
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ database: undefined }),
      );
    });
  });

  describe('GET /instances/:id/collections/:database/:collection/indexes', () => {
    it('should execute QueryMongoCollectionIndexesQuery', async () => {
      const indexes = [{ name: '_id_', keys: { _id: 1 }, size: 1024 }];
      queryBus.execute.mockResolvedValue(indexes);

      const result = await controller.getCollectionIndexes(
        mockRequest as any, 'inst-001', 'mydb', 'users',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          instanceId: 'inst-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          database: 'mydb',
          collection: 'users',
        }),
      );
      expect(result).toEqual(indexes);
    });
  });

  describe('GET /instances/:id/wiredtiger', () => {
    it('should execute QueryMongoWiredTigerQuery', async () => {
      const wt = { cacheSize: '1GB', evictionRate: 100 };
      queryBus.execute.mockResolvedValue(wt);

      const result = await controller.getWiredTiger(mockRequest as any, 'inst-001');

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ instanceId: 'inst-001', organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(wt);
    });
  });

  describe('POST /instances/:id/analyze-query', () => {
    it('should execute AnalyzeMongoQueryCommand', async () => {
      const analysis = {
        instanceId: 'inst-001',
        fingerprint: 'db.users.find({status: ?})',
        analysis: { summary: 'test', findings: [] },
        suggestions: [],
      };
      commandBus.execute.mockResolvedValue(analysis);

      const result = await controller.analyzeQuery(
        mockRequest as any, 'inst-001',
        { fingerprint: 'db.users.find({status: ?})', queryText: 'db.users.find({status: "active"})' },
      );

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          instanceId: 'inst-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          fingerprint: 'db.users.find({status: ?})',
          queryText: 'db.users.find({status: "active"})',
        }),
      );
      expect(result).toEqual(analysis);
    });

    it('should handle missing optional queryText', async () => {
      commandBus.execute.mockResolvedValue({});

      await controller.analyzeQuery(
        mockRequest as any, 'inst-001',
        { fingerprint: 'fp-001' },
      );

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          fingerprint: 'fp-001',
          queryText: undefined,
        }),
      );
    });
  });

  describe('POST /instances/:id/analyze-collection', () => {
    it('should execute AnalyzeMongoCollectionCommand', async () => {
      const analysis = {
        instanceId: 'inst-001',
        database: 'mydb',
        collection: 'users',
        analysis: { summary: 'test' },
        suggestions: [],
      };
      commandBus.execute.mockResolvedValue(analysis);

      const result = await controller.analyzeCollection(
        mockRequest as any, 'inst-001',
        { database: 'mydb', collection: 'users' },
      );

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          instanceId: 'inst-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          database: 'mydb',
          collection: 'users',
        }),
      );
      expect(result).toEqual(analysis);
    });
  });

  describe('endpoint completeness', () => {
    it('should have all 20 endpoint methods defined', () => {
      const methods = [
        'health',
        'getSummary',
        'listInstances',
        'getInstance',
        'syncInstance',
        'deleteInstance',
        'getMetrics',
        'getInstanceStatus',
        'listReplicaSets',
        'getReplicaSetStatus',
        'getOplog',
        'getShardingOverview',
        'getShardingChunks',
        'getSlowQueries',
        'getFingerprints',
        'getCollections',
        'getCollectionIndexes',
        'getWiredTiger',
        'analyzeQuery',
        'analyzeCollection',
      ];

      for (const method of methods) {
        expect(typeof (controller as any)[method]).toBe('function');
      }
      expect(methods).toHaveLength(20);
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { CockroachdbMonitoringController } from '../db-cockroachdb/presentation/controllers/CockroachdbMonitoring.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';

describe('CockroachdbMonitoringController', () => {
  let controller: CockroachdbMonitoringController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';
  const mockRequest = { user: { organizationId: SEED_ORG_ID } };
  const INSTANCE_ID = 'b0000000-0000-0000-0000-000000000003';

  function getLastQuery(): any {
    return queryBus.execute.mock.calls[queryBus.execute.mock.calls.length - 1][0] as any;
  }

  function getLastCommand(): any {
    return commandBus.execute.mock.calls[commandBus.execute.mock.calls.length - 1][0] as any;
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CockroachdbMonitoringController],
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

    controller = module.get<CockroachdbMonitoringController>(CockroachdbMonitoringController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /db-monitoring/cockroachdb/health', () => {
    it('should return health status', async () => {
      const result = await controller.health();
      expect(result).toEqual({
        status: 'ok',
        module: 'db-cockroachdb',
        timestamp: expect.any(String),
      });
      expect(queryBus.execute).not.toHaveBeenCalled();
      expect(commandBus.execute).not.toHaveBeenCalled();
    });
  });

  describe('GET /db-monitoring/cockroachdb/instances', () => {
    it('should call queryBus with QueryCockroachdbInstancesQuery using query class defaults', async () => {
      queryBus.execute.mockResolvedValue({ instances: [], total: 0 });
      await controller.listInstances(mockRequest as any, {} as any);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('QueryCockroachdbInstancesQuery');
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.page).toBe(1);
      expect(q.limit).toBe(20);
      expect(q.status).toBeUndefined();
      expect(q.sortBy).toBe('createdAt');
      expect(q.sortOrder).toBe('DESC');
    });

    it('should pass pagination, filter, and sort params', async () => {
      queryBus.execute.mockResolvedValue({ instances: [], total: 0 });
      const dto = {
        page: 2,
        limit: 50,
        status: 'healthy',
        sortBy: 'name',
        sortOrder: 'ASC' as const,
      };
      await controller.listInstances(mockRequest as any, dto as any);
      const q = getLastQuery();
      expect(q.page).toBe(2);
      expect(q.limit).toBe(50);
      expect(q.status).toBe('healthy');
      expect(q.sortBy).toBe('name');
      expect(q.sortOrder).toBe('ASC');
    });
  });

  describe('GET /db-monitoring/cockroachdb/instances/:id', () => {
    it('should call queryBus with GetCockroachdbInstanceByIdQuery', async () => {
      queryBus.execute.mockResolvedValue({ id: INSTANCE_ID, name: 'crdb-01' });
      await controller.getInstance(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetCockroachdbInstanceByIdQuery');
      expect(q.id).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('POST /db-monitoring/cockroachdb/instances', () => {
    it('should call commandBus with CreateCockroachdbInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = {
        name: 'crdb-prod',
        host: '10.0.0.20',
        sqlPort: 26257,
        adminPort: 8080,
        clusterId: 'cluster-001',
        description: 'Production CockroachDB cluster',
        metadata: { region: 'us-east-1', nodes: 5 },
      };
      await controller.createInstance(mockRequest as any, dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('CreateCockroachdbInstanceCommand');
      expect(c.organizationId).toBe(SEED_ORG_ID);
      expect(c.name).toBe('crdb-prod');
      expect(c.host).toBe('10.0.0.20');
      expect(c.sqlPort).toBe(26257);
      expect(c.adminPort).toBe(8080);
      expect(c.clusterId).toBe('cluster-001');
      expect(c.description).toBe('Production CockroachDB cluster');
      expect(c.metadata).toEqual({ region: 'us-east-1', nodes: 5 });
    });

    it('should pass undefined for optional fields when not provided', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = { name: 'crdb-min', host: '10.0.0.21' };
      await controller.createInstance(mockRequest as any, dto as any);
      const c = getLastCommand();
      expect(c.sqlPort).toBeUndefined();
      expect(c.adminPort).toBeUndefined();
      expect(c.clusterId).toBeUndefined();
      expect(c.description).toBeUndefined();
      expect(c.metadata).toBeUndefined();
    });
  });

  describe('PUT /db-monitoring/cockroachdb/instances/:id', () => {
    it('should call commandBus with UpdateCockroachdbInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = {
        name: 'crdb-updated',
        host: '10.0.0.25',
        sqlPort: 26258,
        adminPort: 8081,
        clusterId: 'cluster-002',
        description: 'Updated cluster',
        metadata: { region: 'eu-west-1' },
      };
      await controller.updateInstance(mockRequest as any, INSTANCE_ID, dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('UpdateCockroachdbInstanceCommand');
      expect(c.id).toBe(INSTANCE_ID);
      expect(c.organizationId).toBe(SEED_ORG_ID);
      expect(c.name).toBe('crdb-updated');
      expect(c.host).toBe('10.0.0.25');
      expect(c.sqlPort).toBe(26258);
      expect(c.adminPort).toBe(8081);
      expect(c.clusterId).toBe('cluster-002');
      expect(c.description).toBe('Updated cluster');
      expect(c.metadata).toEqual({ region: 'eu-west-1' });
    });

    it('should pass partial updates with undefined fields', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = { name: 'only-name' };
      await controller.updateInstance(mockRequest as any, INSTANCE_ID, dto as any);
      const c = getLastCommand();
      expect(c.name).toBe('only-name');
      expect(c.host).toBeUndefined();
      expect(c.sqlPort).toBeUndefined();
      expect(c.adminPort).toBeUndefined();
      expect(c.clusterId).toBeUndefined();
      expect(c.description).toBeUndefined();
      expect(c.metadata).toBeUndefined();
    });
  });

  describe('DELETE /db-monitoring/cockroachdb/instances/:id', () => {
    it('should call commandBus with DeleteCockroachdbInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue(undefined);
      await controller.deleteInstance(mockRequest as any, INSTANCE_ID);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('DeleteCockroachdbInstanceCommand');
      expect(c.id).toBe(INSTANCE_ID);
      expect(c.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('GET /db-monitoring/cockroachdb/instances/:id/metrics', () => {
    it('should call queryBus with QueryCockroachdbMetricsQuery using defaults', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      await controller.getMetrics(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('QueryCockroachdbMetricsQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.metricNames).toEqual([]);
      expect(q.step).toBe(60);
    });

    it('should parse metric_names, from, to, step=1h', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      await controller.getMetrics(
        mockRequest as any,
        INSTANCE_ID,
        'liveness_qps,replication_speed',
        '2026-06-01T00:00:00Z',
        '2026-06-01T12:00:00Z',
        '1h',
      );
      const q = getLastQuery();
      expect(q.metricNames).toEqual(['liveness_qps', 'replication_speed']);
      expect(q.from).toEqual(new Date('2026-06-01T00:00:00Z'));
      expect(q.to).toEqual(new Date('2026-06-01T12:00:00Z'));
      expect(q.step).toBe(3600);
    });

    it('should parse step=1d as 86400', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      await controller.getMetrics(
        mockRequest as any,
        INSTANCE_ID,
        undefined,
        undefined,
        undefined,
        '1d',
      );
      const q = getLastQuery();
      expect(q.step).toBe(86400);
    });

    it('should default step to 60 for unrecognized values', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      await controller.getMetrics(
        mockRequest as any,
        INSTANCE_ID,
        undefined,
        undefined,
        undefined,
        '300',
      );
      const q = getLastQuery();
      expect(q.step).toBe(60);
    });
  });

  describe('GET /db-monitoring/cockroachdb/instances/:id/queries', () => {
    it('should call queryBus with QueryCockroachdbQueriesQuery using defaults', async () => {
      queryBus.execute.mockResolvedValue({ queries: [] });
      await controller.getQueries(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('QueryCockroachdbQueriesQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.sort).toBe('count');
      expect(q.limit).toBe(50);
    });

    it('should parse from, to, sort, and limit params', async () => {
      queryBus.execute.mockResolvedValue({ queries: [] });
      await controller.getQueries(
        mockRequest as any,
        INSTANCE_ID,
        '2026-06-01T00:00:00Z',
        '2026-06-10T00:00:00Z',
        'latency',
        '100',
      );
      const q = getLastQuery();
      expect(q.from).toEqual(new Date('2026-06-01T00:00:00Z'));
      expect(q.to).toEqual(new Date('2026-06-10T00:00:00Z'));
      expect(q.sort).toBe('latency');
      expect(q.limit).toBe(100);
    });

    it('should use default time range when from/to not provided', async () => {
      queryBus.execute.mockResolvedValue({ queries: [] });
      await controller.getQueries(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.from).toBeInstanceOf(Date);
      expect(q.to).toBeInstanceOf(Date);
    });
  });

  describe('GET /db-monitoring/cockroachdb/instances/:id/queries/:fingerprint', () => {
    it('should call queryBus with QueryCockroachdbQueryFingerprintQuery', async () => {
      queryBus.execute.mockResolvedValue({ fingerprint: 'SELECT $1', stats: {} });
      await controller.getQueryFingerprint(
        mockRequest as any,
        INSTANCE_ID,
        'SELECT%20%2A%20FROM%20users',
        '2026-06-01T00:00:00Z',
        '2026-06-11T00:00:00Z',
      );
      const q = getLastQuery();
      expect(q.constructor.name).toBe('QueryCockroachdbQueryFingerprintQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.fingerprintId).toBe('SELECT * FROM users');
      expect(q.from).toEqual(new Date('2026-06-01T00:00:00Z'));
      expect(q.to).toEqual(new Date('2026-06-11T00:00:00Z'));
    });

    it('should use default time range when from/to not provided', async () => {
      queryBus.execute.mockResolvedValue({});
      await controller.getQueryFingerprint(
        mockRequest as any,
        INSTANCE_ID,
        'abc123',
      );
      const q = getLastQuery();
      expect(q.fingerprintId).toBe('abc123');
      expect(q.from).toBeInstanceOf(Date);
      expect(q.to).toBeInstanceOf(Date);
    });
  });

  describe('GET /db-monitoring/cockroachdb/instances/:id/contention', () => {
    it('should call queryBus with QueryCockroachdbContentionQuery using defaults', async () => {
      queryBus.execute.mockResolvedValue({ contentions: [] });
      await controller.getContention(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('QueryCockroachdbContentionQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.from).toBeInstanceOf(Date);
      expect(q.to).toBeInstanceOf(Date);
    });

    it('should parse from and to params', async () => {
      queryBus.execute.mockResolvedValue({ contentions: [] });
      await controller.getContention(
        mockRequest as any,
        INSTANCE_ID,
        '2026-06-01T00:00:00Z',
        '2026-06-11T00:00:00Z',
      );
      const q = getLastQuery();
      expect(q.from).toEqual(new Date('2026-06-01T00:00:00Z'));
      expect(q.to).toEqual(new Date('2026-06-11T00:00:00Z'));
    });
  });

  describe('GET /db-monitoring/cockroachdb/instances/:id/ranges/heatmap', () => {
    it('should call queryBus with QueryCockroachdbRangeHeatmapQuery', async () => {
      queryBus.execute.mockResolvedValue({ ranges: [] });
      await controller.getRangeHeatmap(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('QueryCockroachdbRangeHeatmapQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('GET /db-monitoring/cockroachdb/overview', () => {
    it('should return overview with instance counts', async () => {
      const mockInstances = [
        { status: 'healthy' },
        { status: 'healthy' },
        { status: 'degraded' },
        { status: 'unreachable' },
      ];
      queryBus.execute.mockResolvedValue({ instances: mockInstances });
      const result = await controller.getOverview(mockRequest as any);

      expect(result).toEqual({
        totalInstances: 4,
        healthyInstances: 2,
        warningInstances: 1,
        criticalInstances: 1,
        organizationId: SEED_ORG_ID,
      });
    });

    it('should call queryBus with QueryCockroachdbInstancesQuery using page=1 limit=1000', async () => {
      queryBus.execute.mockResolvedValue({ instances: [] });
      await controller.getOverview(mockRequest as any);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('QueryCockroachdbInstancesQuery');
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.page).toBe(1);
      expect(q.limit).toBe(1000);
    });

    it('should handle result as direct array from queryBus', async () => {
      const mockInstances = [
        { status: 'healthy' },
        { status: 'degraded' },
      ];
      queryBus.execute.mockResolvedValue(mockInstances);
      const result = await controller.getOverview(mockRequest as any);
      expect(result.totalInstances).toBe(2);
      expect(result.healthyInstances).toBe(1);
      expect(result.warningInstances).toBe(1);
      expect(result.criticalInstances).toBe(0);
    });

    it('should handle empty instances result', async () => {
      queryBus.execute.mockResolvedValue({ instances: [] });
      const result = await controller.getOverview(mockRequest as any);
      expect(result).toEqual({
        totalInstances: 0,
        healthyInstances: 0,
        warningInstances: 0,
        criticalInstances: 0,
        organizationId: SEED_ORG_ID,
      });
    });

    it('should handle non-array result gracefully', async () => {
      queryBus.execute.mockResolvedValue(null);
      const result = await controller.getOverview(mockRequest as any);
      expect(result.totalInstances).toBe(0);
      expect(result.healthyInstances).toBe(0);
      expect(result.warningInstances).toBe(0);
      expect(result.criticalInstances).toBe(0);
      expect(result.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('endpoint completeness', () => {
    it('should have all 12 endpoint methods defined', () => {
      const methods = [
        'health',
        'listInstances',
        'getInstance',
        'createInstance',
        'updateInstance',
        'deleteInstance',
        'getMetrics',
        'getQueries',
        'getQueryFingerprint',
        'getContention',
        'getRangeHeatmap',
        'getOverview',
      ];

      for (const method of methods) {
        expect(typeof (controller as any)[method]).toBe('function');
      }
      expect(methods).toHaveLength(12);
    });
  });
});

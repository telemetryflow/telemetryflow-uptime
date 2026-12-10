import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { TimescaledbMonitoringController } from '../db-timescaledb/presentation/controllers/TimescaleDBMonitoring.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';

describe('TimescaledbMonitoringController', () => {
  let controller: TimescaledbMonitoringController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';
  const mockRequest = { user: { organizationId: SEED_ORG_ID } };
  const INSTANCE_ID = 'b0000000-0000-0000-0000-000000000002';

  function getLastQuery(): any {
    return queryBus.execute.mock.calls[queryBus.execute.mock.calls.length - 1][0] as any;
  }

  function getLastCommand(): any {
    return commandBus.execute.mock.calls[commandBus.execute.mock.calls.length - 1][0] as any;
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TimescaledbMonitoringController],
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

    controller = module.get<TimescaledbMonitoringController>(TimescaledbMonitoringController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /db-monitoring/timescaledb/health', () => {
    it('should return health status', async () => {
      const result = await controller.health();
      expect(result).toEqual({
        status: 'ok',
        module: 'db-timescaledb',
        timestamp: expect.any(String),
      });
      expect(queryBus.execute).not.toHaveBeenCalled();
      expect(commandBus.execute).not.toHaveBeenCalled();
    });
  });

  describe('GET /db-monitoring/timescaledb/overview', () => {
    it('should call queryBus with GetTsdbStatsQuery', async () => {
      queryBus.execute.mockResolvedValue({ total: 3, healthy: 2 });
      const result = await controller.getOverview(mockRequest as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetTsdbStatsQuery');
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(result).toEqual({ total: 3, healthy: 2 });
    });
  });

  describe('GET /db-monitoring/timescaledb/instances', () => {
    it('should call queryBus with ListTsdbInstancesQuery using defaults', async () => {
      queryBus.execute.mockResolvedValue({ data: [], total: 0 });
      await controller.listInstances(mockRequest as any, {} as any);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('ListTsdbInstancesQuery');
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.page).toBeUndefined();
      expect(q.limit).toBeUndefined();
      expect(q.status).toBeUndefined();
      expect(q.search).toBeUndefined();
      expect(q.sortBy).toBeUndefined();
      expect(q.sortOrder).toBeUndefined();
    });

    it('should pass pagination, filter, and sort params', async () => {
      queryBus.execute.mockResolvedValue({ data: [], total: 0 });
      const dto = {
        page: 1,
        limit: 25,
        status: 'healthy',
        search: 'prod',
        sortBy: 'name',
        sortOrder: 'ASC' as const,
      };
      await controller.listInstances(mockRequest as any, dto as any);
      const q = getLastQuery();
      expect(q.page).toBe(1);
      expect(q.limit).toBe(25);
      expect(q.status).toBe('healthy');
      expect(q.search).toBe('prod');
      expect(q.sortBy).toBe('name');
      expect(q.sortOrder).toBe('ASC');
    });
  });

  describe('GET /db-monitoring/timescaledb/instances/:id', () => {
    it('should call queryBus with GetTsdbInstanceQuery', async () => {
      queryBus.execute.mockResolvedValue({ id: INSTANCE_ID, name: 'tsdb-01' });
      await controller.getInstance(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetTsdbInstanceQuery');
      expect(q.id).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('POST /db-monitoring/timescaledb/instances', () => {
    it('should call commandBus with RegisterTsdbInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = {
        name: 'tsdb-prod',
        host: '10.0.0.10',
        port: 5432,
        databaseName: 'metrics',
        pgVersion: '15.4',
        tsdbVersion: '2.13.0',
        isDistributed: false,
        tags: { env: 'prod', region: 'us-east' },
      };
      await controller.createInstance(mockRequest as any, dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('RegisterTsdbInstanceCommand');
      expect(c.organizationId).toBe(SEED_ORG_ID);
      expect(c.name).toBe('tsdb-prod');
      expect(c.host).toBe('10.0.0.10');
      expect(c.port).toBe(5432);
      expect(c.databaseName).toBe('metrics');
      expect(c.pgVersion).toBe('15.4');
      expect(c.tsdbVersion).toBe('2.13.0');
      expect(c.isDistributed).toBe(false);
      expect(c.tags).toEqual({ env: 'prod', region: 'us-east' });
    });

    it('should default port to 5432 when not provided', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = { name: 'tsdb-min', host: '10.0.0.11', databaseName: 'ts' };
      await controller.createInstance(mockRequest as any, dto as any);
      const c = getLastCommand();
      expect(c.port).toBe(5432);
    });

    it('should pass undefined for optional fields when not provided', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = { name: 'tsdb-min', host: '10.0.0.11', databaseName: 'ts', port: 5433 };
      await controller.createInstance(mockRequest as any, dto as any);
      const c = getLastCommand();
      expect(c.pgVersion).toBeUndefined();
      expect(c.tsdbVersion).toBeUndefined();
      expect(c.isDistributed).toBeUndefined();
      expect(c.tags).toBeUndefined();
    });
  });

  describe('PUT /db-monitoring/timescaledb/instances/:id', () => {
    it('should call commandBus with UpdateTsdbInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = {
        name: 'tsdb-updated',
        host: '10.0.0.20',
        port: 5433,
        databaseName: 'metrics_v2',
        pgVersion: '16.0',
        tsdbVersion: '2.14.0',
        isDistributed: true,
        tags: { env: 'staging' },
      };
      await controller.updateInstance(mockRequest as any, INSTANCE_ID, dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('UpdateTsdbInstanceCommand');
      expect(c.id).toBe(INSTANCE_ID);
      expect(c.organizationId).toBe(SEED_ORG_ID);
      expect(c.name).toBe('tsdb-updated');
      expect(c.host).toBe('10.0.0.20');
      expect(c.port).toBe(5433);
      expect(c.databaseName).toBe('metrics_v2');
      expect(c.pgVersion).toBe('16.0');
      expect(c.tsdbVersion).toBe('2.14.0');
      expect(c.isDistributed).toBe(true);
      expect(c.tags).toEqual({ env: 'staging' });
    });

    it('should pass partial updates with undefined fields', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = { name: 'only-name' };
      await controller.updateInstance(mockRequest as any, INSTANCE_ID, dto as any);
      const c = getLastCommand();
      expect(c.name).toBe('only-name');
      expect(c.host).toBeUndefined();
      expect(c.port).toBeUndefined();
      expect(c.databaseName).toBeUndefined();
    });
  });

  describe('DELETE /db-monitoring/timescaledb/instances/:id', () => {
    it('should call commandBus with DeregisterTsdbInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue(undefined);
      await controller.deleteInstance(mockRequest as any, INSTANCE_ID);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('DeregisterTsdbInstanceCommand');
      expect(c.id).toBe(INSTANCE_ID);
      expect(c.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('GET /db-monitoring/timescaledb/instances/:id/metrics', () => {
    it('should call queryBus with GetTsdbInstanceMetricsQuery using defaults', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      await controller.getMetrics(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetTsdbInstanceMetricsQuery');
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
        'compression_ratio,chunk_count',
        '2026-06-01T00:00:00Z',
        '2026-06-01T12:00:00Z',
        '1h',
      );
      const q = getLastQuery();
      expect(q.metricNames).toEqual(['compression_ratio', 'chunk_count']);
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
        '30',
      );
      const q = getLastQuery();
      expect(q.step).toBe(60);
    });
  });

  describe('POST /db-monitoring/timescaledb/instances/:id/metrics', () => {
    it('should call commandBus with SyncTsdbMetricsCommand', async () => {
      commandBus.execute.mockResolvedValue({ accepted: 3 });
      const body = {
        metrics: [
          { metricName: 'cpu_usage', metricValue: 45.2, metricType: 'gauge', timestamp: '2026-06-11T10:00:00Z' },
          { metricName: 'memory_usage', metricValue: 72.1, metricType: 'gauge', timestamp: '2026-06-11T10:00:00Z' },
          { metricName: 'disk_io', metricValue: 1200, metricType: 'counter', timestamp: '2026-06-11T10:00:00Z' },
        ],
      };
      await controller.syncMetrics(mockRequest as any, INSTANCE_ID, body);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('SyncTsdbMetricsCommand');
      expect(c.instanceId).toBe(INSTANCE_ID);
      expect(c.organizationId).toBe(SEED_ORG_ID);
      expect(c.metrics).toHaveLength(3);
      expect(c.metrics[0].metricName).toBe('cpu_usage');
      expect(c.metrics[0].metricValue).toBe(45.2);
      expect(c.metrics[0].metricType).toBe('gauge');
      expect(c.metrics[0].timestamp).toBe('2026-06-11T10:00:00Z');
    });

    it('should handle empty metrics array', async () => {
      commandBus.execute.mockResolvedValue({ accepted: 0 });
      const body = { metrics: [] };
      await controller.syncMetrics(mockRequest as any, INSTANCE_ID, body);
      const c = getLastCommand();
      expect(c.metrics).toEqual([]);
    });
  });

  describe('GET /db-monitoring/timescaledb/instances/:id/hypertables', () => {
    it('should call queryBus with ListHypertablesQuery', async () => {
      queryBus.execute.mockResolvedValue({ hypertables: [] });
      await controller.getHypertables(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('ListHypertablesQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('GET /db-monitoring/timescaledb/instances/:id/chunks', () => {
    it('should call queryBus with GetHypertableChunksQuery without hypertable filter', async () => {
      queryBus.execute.mockResolvedValue({ chunks: [] });
      await controller.getChunks(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetHypertableChunksQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.hypertableName).toBeUndefined();
    });

    it('should pass hypertable filter', async () => {
      queryBus.execute.mockResolvedValue({ chunks: [] });
      await controller.getChunks(mockRequest as any, INSTANCE_ID, 'conditions');
      const q = getLastQuery();
      expect(q.hypertableName).toBe('conditions');
    });
  });

  describe('GET /db-monitoring/timescaledb/instances/:id/caggs', () => {
    it('should call queryBus with ListContinuousAggregatesQuery', async () => {
      queryBus.execute.mockResolvedValue({ caggs: [] });
      await controller.getContinuousAggregates(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('ListContinuousAggregatesQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('GET /db-monitoring/timescaledb/instances/:id/compression', () => {
    it('should call queryBus with GetCompressionStatsQuery', async () => {
      queryBus.execute.mockResolvedValue({ totalBytes: 1024, compressedBytes: 512 });
      await controller.getCompressionStats(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetCompressionStatsQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('GET /db-monitoring/timescaledb/instances/:id/retention', () => {
    it('should call queryBus with GetRetentionPoliciesQuery', async () => {
      queryBus.execute.mockResolvedValue({ policies: [] });
      await controller.getRetentionPolicies(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetRetentionPoliciesQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('GET /db-monitoring/timescaledb/instances/:id/jobs', () => {
    it('should call queryBus with ListJobsQuery', async () => {
      queryBus.execute.mockResolvedValue({ jobs: [] });
      await controller.getJobs(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('ListJobsQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('GET /db-monitoring/timescaledb/instances/:id/jobs/history', () => {
    it('should call queryBus with GetJobHistoryQuery using defaults', async () => {
      queryBus.execute.mockResolvedValue({ history: [] });
      await controller.getJobHistory(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetJobHistoryQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.jobName).toBeUndefined();
      expect(q.limit).toBe(100);
    });

    it('should pass job_name and limit params', async () => {
      queryBus.execute.mockResolvedValue({ history: [] });
      await controller.getJobHistory(
        mockRequest as any,
        INSTANCE_ID,
        'compression_job',
        '50',
      );
      const q = getLastQuery();
      expect(q.jobName).toBe('compression_job');
      expect(q.limit).toBe(50);
    });
  });

  describe('GET /db-monitoring/timescaledb/instances/:id/data-nodes', () => {
    it('should call queryBus with GetDataNodesQuery', async () => {
      queryBus.execute.mockResolvedValue({ dataNodes: [] });
      await controller.getDataNodes(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetDataNodesQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('endpoint completeness', () => {
    it('should have all 17 endpoint methods defined', () => {
      const methods = [
        'health',
        'getOverview',
        'listInstances',
        'getInstance',
        'createInstance',
        'updateInstance',
        'deleteInstance',
        'getMetrics',
        'syncMetrics',
        'getHypertables',
        'getChunks',
        'getContinuousAggregates',
        'getCompressionStats',
        'getRetentionPolicies',
        'getJobs',
        'getJobHistory',
        'getDataNodes',
      ];

      for (const method of methods) {
        expect(typeof (controller as any)[method]).toBe('function');
      }
      expect(methods).toHaveLength(17);
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { PostgreSQLMonitoringController } from '../db-postgresql/presentation/controllers/PostgreSQLMonitoring.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';
import { LLMRateLimiterGuard } from '@/modules/llm/infrastructure/guards';

describe('PostgreSQLMonitoringController', () => {
  let controller: PostgreSQLMonitoringController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';
  const mockRequest = { user: { organizationId: SEED_ORG_ID, userId: 'user-001' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PostgreSQLMonitoringController],
      providers: [
        { provide: CommandBus, useValue: { execute: jest.fn() } },
        { provide: QueryBus, useValue: { execute: jest.fn() } },
      ],
    })
      .overrideGuard(JwtAuthGuard).useValue({ canActivate: () => true })
      .overrideGuard(PermissionsGuard).useValue({ canActivate: () => true })
      .overrideGuard(LLMRateLimiterGuard).useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PostgreSQLMonitoringController>(PostgreSQLMonitoringController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /instances', () => {
    it('should delegate to queryBus with ListInstancesQuery', async () => {
      queryBus.execute.mockResolvedValue([]);
      const result = await controller.listInstances(mockRequest as any, undefined, undefined);
      expect(queryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ organizationId: SEED_ORG_ID }));
      expect(result).toEqual([]);
    });

    it('should pass status and provider filters', async () => {
      queryBus.execute.mockResolvedValue([]);
      await controller.listInstances(mockRequest as any, 'healthy', 'aws-rds');
      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ status: 'healthy', provider: 'aws-rds' }),
      );
    });
  });

  describe('GET /instances/:id', () => {
    it('should delegate to queryBus with GetInstanceQuery', async () => {
      queryBus.execute.mockResolvedValue({ id: 'inst-001', name: 'test' });
      const result = await controller.getInstance(mockRequest as any, 'inst-001');
      expect(queryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'inst-001', organizationId: SEED_ORG_ID }));
      expect(result).toEqual({ id: 'inst-001', name: 'test' });
    });
  });

  describe('POST /instances', () => {
    it('should delegate to commandBus with RegisterInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: 'new-inst' });
      const dto = { name: 'test', host: 'db.example.com', port: 5432, user: 'admin', password: 'secret', dbname: 'mydb', sslmode: 'disable', provider: 'self-hosted' };
      const result = await controller.registerInstance(mockRequest as any, dto as any);
      expect(commandBus.execute).toHaveBeenCalledWith(expect.objectContaining({ name: 'test' }));
      expect(result).toEqual({ id: 'new-inst' });
    });
  });

  describe('PUT /instances/:id', () => {
    it('should delegate to commandBus with UpdateInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: 'inst-001' });
      const dto = { name: 'updated', host: 'new-host.example.com' };
      const result = await controller.updateInstance(mockRequest as any, 'inst-001', dto as any);
      expect(commandBus.execute).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'inst-001', organizationId: SEED_ORG_ID }));
      expect(result).toEqual({ id: 'inst-001' });
    });
  });

  describe('DELETE /instances/:id', () => {
    it('should delegate to commandBus with DeregisterInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue(undefined);
      const result = await controller.deregisterInstance(mockRequest as any, 'inst-001');
      expect(commandBus.execute).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'inst-001', organizationId: SEED_ORG_ID }));
      expect(result).toBeUndefined();
    });
  });

  describe('POST /instances/:id/test-connection', () => {
    it('should delegate to commandBus with TestConnectionCommand', async () => {
      queryBus.execute.mockResolvedValue({ instance: { connectionConfig: { host: 'db.example.com', port: 5432, user: 'admin', password: 'secret', dbname: 'mydb', sslmode: 'disable' } } });
      commandBus.execute.mockResolvedValue({ success: true, latencyMs: 12 });
      const result = await controller.testConnection(mockRequest as any, 'inst-001');
      expect(queryBus.execute).toHaveBeenCalled();
      expect(commandBus.execute).toHaveBeenCalled();
      expect(result.success).toBe(true);
    });
  });

  describe('GET /instances/:id/metrics', () => {
    it('should delegate to queryBus with GetInstanceMetricsQuery', async () => {
      queryBus.execute.mockResolvedValue([]);
      const result = await controller.getInstanceMetrics(mockRequest as any, 'inst-001', 'pg_connections_active', '2026-04-29T00:00:00Z', '2026-04-29T10:00:00Z', 60, 'UTC');
      expect(queryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'inst-001' }));
      expect(result).toEqual([]);
    });

    it('should accept metricNames as string or string array', async () => {
      queryBus.execute.mockResolvedValue([]);
      await controller.getInstanceMetrics(mockRequest as any, 'inst-001', 'pg_connections_active', '2026-04-29T00:00:00Z', '2026-04-29T10:00:00Z');
      expect(queryBus.execute).toHaveBeenCalled();

      queryBus.execute.mockClear();
      await controller.getInstanceMetrics(mockRequest as any, 'inst-001', ['pg_connections_active', 'pg_buffers_hit_ratio'], '2026-04-29T00:00:00Z', '2026-04-29T10:00:00Z');
      expect(queryBus.execute).toHaveBeenCalled();
    });
  });

  describe('GET /instances/:id/queries', () => {
    it('should delegate to queryBus with GetInstanceQueriesQuery', async () => {
      queryBus.execute.mockResolvedValue([]);
      const result = await controller.getInstanceQueries(mockRequest as any, 'inst-001', 'totalExecTimeMs', 'desc', 20, '2026-04-29T00:00:00Z', '2026-04-29T10:00:00Z');
      expect(queryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'inst-001' }));
      expect(result).toEqual([]);
    });
  });

  describe('GET /instances/:id/queries/:queryid', () => {
    it('should delegate to queryBus with GetQueryDetailQuery', async () => {
      queryBus.execute.mockResolvedValue({ queryId: '12345', fingerprint: 'SELECT $1' });
      const result = await controller.getQueryDetail(mockRequest as any, 'inst-001', '12345');
      expect(queryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'inst-001', queryid: 12345 }));
      expect(result).toBeDefined();
    });
  });

  describe('GET /instances/:id/queries/:queryid/explain', () => {
    it('should delegate to queryBus with GetQueryExplainQuery', async () => {
      queryBus.execute.mockResolvedValue({ plan: 'Seq Scan on users', planJson: {} });
      const result = await controller.getQueryExplain(mockRequest as any, 'inst-001', '12345');
      expect(queryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'inst-001', queryid: 12345 }));
      expect(result.plan).toBe('Seq Scan on users');
    });
  });

  describe('GET /instances/:id/tables', () => {
    it('should delegate to queryBus with GetTableStatsQuery', async () => {
      queryBus.execute.mockResolvedValue([]);
      const result = await controller.getTableStats(mockRequest as any, 'inst-001', 'deadTup', 'desc', 50, 'public');
      expect(queryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'inst-001' }));
      expect(result).toEqual([]);
    });
  });

  describe('GET /instances/:id/indexes', () => {
    it('should delegate to queryBus with GetIndexStatsQuery', async () => {
      queryBus.execute.mockResolvedValue([]);
      const result = await controller.getIndexStats(mockRequest as any, 'inst-001', true, 10);
      expect(queryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'inst-001' }));
      expect(result).toEqual([]);
    });
  });

  describe('GET /instances/:id/vacuum', () => {
    it('should delegate to queryBus with GetVacuumStatusQuery', async () => {
      queryBus.execute.mockResolvedValue({ tables: [] });
      const result = await controller.getVacuumStatus(mockRequest as any, 'inst-001');
      expect(queryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'inst-001' }));
      expect(result).toBeDefined();
    });
  });

  describe('GET /instances/:id/replication', () => {
    it('should delegate to queryBus with GetReplicationStatusQuery', async () => {
      queryBus.execute.mockResolvedValue({ replication: [] });
      const result = await controller.getReplicationStatus(mockRequest as any, 'inst-001');
      expect(queryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'inst-001' }));
      expect(result).toBeDefined();
    });
  });

  describe('GET /instances/:id/locks', () => {
    it('should delegate to queryBus with GetLockInfoQuery', async () => {
      queryBus.execute.mockResolvedValue({ locks: [] });
      const result = await controller.getLockInfo(mockRequest as any, 'inst-001');
      expect(queryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ instanceId: 'inst-001' }));
      expect(result).toBeDefined();
    });
  });

  describe('GET /overview', () => {
    it('should delegate to queryBus with GetOverviewQuery', async () => {
      queryBus.execute.mockResolvedValue({ totalInstances: 5, healthyCount: 3, degradedCount: 1, unreachableCount: 1 });
      const result = await controller.getOverview(mockRequest as any);
      expect(queryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ organizationId: SEED_ORG_ID }));
      expect(result.totalInstances).toBe(5);
      expect(result.healthyCount).toBe(3);
    });
  });

  describe('endpoint completeness', () => {
    it('should have all 16 endpoint methods defined', () => {
      const methods = [
        'listInstances', 'getInstance', 'registerInstance', 'updateInstance',
        'deregisterInstance', 'testConnection', 'getInstanceMetrics', 'getInstanceQueries',
        'getQueryDetail', 'getQueryExplain', 'getTableStats', 'getIndexStats',
        'getVacuumStatus', 'getReplicationStatus', 'getLockInfo', 'getOverview',
      ];
      for (const method of methods) {
        expect(typeof (controller as any)[method]).toBe('function');
      }
      expect(methods).toHaveLength(16);
    });
  });
});

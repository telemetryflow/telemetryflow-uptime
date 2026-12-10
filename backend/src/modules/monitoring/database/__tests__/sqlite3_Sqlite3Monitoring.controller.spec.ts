import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { Sqlite3MonitoringController } from '../db-sqlite3/presentation/controllers/Sqlite3Monitoring.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';

describe('Sqlite3MonitoringController', () => {
  let controller: Sqlite3MonitoringController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  const mockRequest = { user: { organizationId: 'a0000000-0000-0000-0000-000000000001' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [Sqlite3MonitoringController],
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

    controller = module.get<Sqlite3MonitoringController>(Sqlite3MonitoringController);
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
        module: 'db-sqlite3',
        timestamp: expect.any(String),
      });
    });

    it('should return a valid ISO timestamp', async () => {
      const result = await controller.health();
      expect(new Date(result.timestamp).toISOString()).toBe(result.timestamp);
    });
  });

  describe('GET /overview', () => {
    it('should execute GetSqliteOverviewQuery with orgId', async () => {
      const overview = { totalInstances: 5, healthyInstances: 3, warningInstances: 1, criticalInstances: 1 };
      queryBus.execute.mockResolvedValue(overview);

      const result = await controller.getOverview(mockRequest as any);

      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(overview);
    });
  });

  describe('GET /instances', () => {
    it('should list instances with defaults', async () => {
      const listResult = { databases: [], total: 0, page: 1, limit: 20, totalPages: 0 };
      queryBus.execute.mockResolvedValue(listResult);

      const result = await controller.listInstances(mockRequest as any, {} as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          status: undefined,
          page: undefined,
          limit: undefined,
        }),
      );
      expect(result).toEqual(listResult);
    });

    it('should pass status, page, and limit from dto', async () => {
      queryBus.execute.mockResolvedValue({ databases: [], total: 0, page: 2, limit: 5, totalPages: 0 });

      await controller.listInstances(mockRequest as any, {
        status: 'healthy',
        page: '2',
        limit: '5',
      } as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          status: 'healthy',
          page: 2,
          limit: 5,
        }),
      );
    });

    it('should handle undefined page/limit when dto fields are absent', async () => {
      queryBus.execute.mockResolvedValue({ databases: [], total: 0, page: 1, limit: 20, totalPages: 0 });

      await controller.listInstances(mockRequest as any, {
        status: 'warning',
      } as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'warning',
          page: undefined,
          limit: undefined,
        }),
      );
    });
  });

  describe('GET /instances/:id', () => {
    it('should execute GetSqliteDatabaseQuery with id and orgId', async () => {
      const dbData = { id: 'db-001', name: 'test.db' };
      queryBus.execute.mockResolvedValue(dbData);

      const result = await controller.getInstance(mockRequest as any, 'db-001');

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'db-001', organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(dbData);
    });
  });

  describe('POST /instances', () => {
    it('should execute SyncSqliteDatabaseCommand and return result', async () => {
      commandBus.execute.mockResolvedValue({ id: 'new-db-001' });

      const dto = {
        name: 'mydb.sqlite',
        filePath: '/data/mydb.sqlite',
        fileSize: 1024,
        journalMode: 'wal',
        pageCount: 256,
        pageSize: 4096,
        utilizationPct: 75.5,
        metadata: { app: 'test' },
      };

      const result = await controller.createInstance(mockRequest as any, dto as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          name: 'mydb.sqlite',
          filePath: '/data/mydb.sqlite',
          fileSize: 1024,
          journalMode: 'wal',
          pageCount: 256,
          pageSize: 4096,
          utilizationPct: 75.5,
          metadata: { app: 'test' },
        }),
      );
      expect(result).toEqual({ id: 'new-db-001' });
    });

    it('should pass undefined for optional fields when not provided', async () => {
      commandBus.execute.mockResolvedValue({ id: 'new-db-002' });

      const dto = {
        name: 'minimal.db',
        filePath: '/data/minimal.db',
      };

      await controller.createInstance(mockRequest as any, dto as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          fileSize: undefined,
          journalMode: undefined,
          pageCount: undefined,
          pageSize: undefined,
          utilizationPct: undefined,
          metadata: undefined,
        }),
      );
    });
  });

  describe('PUT /instances/:id', () => {
    it('should execute UpdateSqliteDatabaseCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: 'db-001' });

      const dto = {
        name: 'renamed.db',
        fileSize: 2048,
        metadata: { updated: true },
      };

      const result = await controller.updateInstance(mockRequest as any, 'db-001', dto as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'db-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          name: 'renamed.db',
          fileSize: 2048,
          metadata: { updated: true },
        }),
      );
      expect(result).toEqual({ id: 'db-001' });
    });

    it('should pass undefined for unset optional fields', async () => {
      commandBus.execute.mockResolvedValue({ id: 'db-001' });

      await controller.updateInstance(mockRequest as any, 'db-001', {} as any);

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'db-001',
          name: undefined,
          filePath: undefined,
          fileSize: undefined,
          journalMode: undefined,
          pageCount: undefined,
          pageSize: undefined,
          utilizationPct: undefined,
          metadata: undefined,
        }),
      );
    });
  });

  describe('DELETE /instances/:id', () => {
    it('should execute DeleteSqliteDatabaseCommand', async () => {
      commandBus.execute.mockResolvedValue(undefined);

      await controller.deleteInstance(mockRequest as any, 'db-001');

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'db-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
        }),
      );
    });
  });

  describe('GET /instances/:id/metrics', () => {
    it('should parse metric_names and execute GetSqliteMetricsQuery', async () => {
      const metricsResult = [{ metric: 'page_hit_ratio', values: [] }];
      queryBus.execute.mockResolvedValue(metricsResult);

      const dto = {
        metric_names: 'page_hit_ratio,cache_size',
        from: '2026-01-01T00:00:00Z',
        to: '2026-01-02T00:00:00Z',
        step: '1h',
      };

      const result = await controller.getMetrics(mockRequest as any, 'db-001', dto as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          instanceId: 'db-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          metricNames: ['page_hit_ratio', 'cache_size'],
          step: 3600,
        }),
      );
      expect(result).toEqual(metricsResult);
    });

    it('should default metricNames to empty array when metric_names not provided', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getMetrics(mockRequest as any, 'db-001', {} as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ metricNames: [] }),
      );
    });

    it('should default from to 1 hour ago when not provided', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getMetrics(mockRequest as any, 'db-001', {} as any);

      const callArg = queryBus.execute.mock.calls[0][0] as any;
      const expectedFrom = new Date(Date.now() - 3600_000);
      expect(callArg.from.getTime()).toBeGreaterThanOrEqual(expectedFrom.getTime() - 100);
      expect(callArg.from.getTime()).toBeLessThanOrEqual(expectedFrom.getTime() + 100);
    });

    it('should default to to now when not provided', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getMetrics(mockRequest as any, 'db-001', {} as any);

      const callArg = queryBus.execute.mock.calls[0][0] as any;
      const now = new Date();
      expect(callArg.to.getTime()).toBeGreaterThanOrEqual(now.getTime() - 100);
      expect(callArg.to.getTime()).toBeLessThanOrEqual(now.getTime() + 100);
    });

    it('should parse step as 60 when step is not 1h or 1d', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getMetrics(mockRequest as any, 'db-001', { step: '5m' } as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ step: 60 }),
      );
    });

    it('should parse step as 86400 when step is 1d', async () => {
      queryBus.execute.mockResolvedValue([]);

      await controller.getMetrics(mockRequest as any, 'db-001', { step: '1d' } as any);

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ step: 86400 }),
      );
    });

    it('should parse from/to strings into Date objects', async () => {
      queryBus.execute.mockResolvedValue([]);

      const dto = {
        from: '2026-06-01T00:00:00Z',
        to: '2026-06-10T00:00:00Z',
      };

      await controller.getMetrics(mockRequest as any, 'db-001', dto as any);

      const callArg = queryBus.execute.mock.calls[0][0] as any;
      expect(callArg.from).toBeInstanceOf(Date);
      expect(callArg.to).toBeInstanceOf(Date);
      expect(callArg.from.toISOString()).toBe('2026-06-01T00:00:00.000Z');
      expect(callArg.to.toISOString()).toBe('2026-06-10T00:00:00.000Z');
    });
  });

  describe('GET /instances/:id/tables', () => {
    it('should execute GetSqliteTablesQuery', async () => {
      const tables = [{ name: 'users', rowCount: 100 }];
      queryBus.execute.mockResolvedValue(tables);

      const result = await controller.getTables(mockRequest as any, 'db-001');

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ databaseId: 'db-001', organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(tables);
    });
  });

  describe('GET /instances/:id/pragmas', () => {
    it('should execute GetSqlitePragmasQuery', async () => {
      const pragmas = { journal_mode: 'wal', synchronous: 'NORMAL' };
      queryBus.execute.mockResolvedValue(pragmas);

      const result = await controller.getPragmas(mockRequest as any, 'db-001');

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ databaseId: 'db-001', organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(pragmas);
    });
  });

  describe('GET /instances/:id/integrity', () => {
    it('should execute GetSqliteIntegrityQuery with parsed dates', async () => {
      const integrityResult = { status: 'ok', checks: 42 };
      queryBus.execute.mockResolvedValue(integrityResult);

      const result = await controller.getIntegrity(
        mockRequest as any,
        'db-001',
        '2026-01-01T00:00:00Z',
        '2026-01-10T00:00:00Z',
      );

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          databaseId: 'db-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          from: new Date('2026-01-01T00:00:00Z'),
          to: new Date('2026-01-10T00:00:00Z'),
        }),
      );
      expect(result).toEqual(integrityResult);
    });

    it('should default from to 24 hours ago when not provided', async () => {
      queryBus.execute.mockResolvedValue({});

      await controller.getIntegrity(mockRequest as any, 'db-001', undefined, undefined);

      const callArg = queryBus.execute.mock.calls[0][0] as any;
      const expectedFrom = new Date(Date.now() - 86400_000);
      expect(callArg.from.getTime()).toBeGreaterThanOrEqual(expectedFrom.getTime() - 100);
      expect(callArg.to).toBeInstanceOf(Date);
    });
  });

  describe('POST /instances/:id/integrity', () => {
    it('should execute TriggerIntegrityCheckCommand', async () => {
      const checkResult = { checkId: 'chk-001', status: 'running' };
      commandBus.execute.mockResolvedValue(checkResult);

      const dto = { checkType: 'full' };

      const result = await controller.triggerIntegrityCheck(
        mockRequest as any,
        'db-001',
        dto as any,
      );

      expect(commandBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({
          databaseId: 'db-001',
          organizationId: 'a0000000-0000-0000-0000-000000000001',
          checkType: 'full',
        }),
      );
      expect(result).toEqual(checkResult);
    });
  });

  describe('GET /instances/:id/locks', () => {
    it('should execute GetSqliteLocksQuery', async () => {
      const locks = [{ lockType: 'EXCLUSIVE', heldBy: 'conn-1' }];
      queryBus.execute.mockResolvedValue(locks);

      const result = await controller.getLocks(mockRequest as any, 'db-001');

      expect(queryBus.execute).toHaveBeenCalledWith(
        expect.objectContaining({ databaseId: 'db-001', organizationId: 'a0000000-0000-0000-0000-000000000001' }),
      );
      expect(result).toEqual(locks);
    });
  });

  describe('endpoint completeness', () => {
    it('should have all 13 endpoint methods defined', () => {
      const methods = [
        'health',
        'getOverview',
        'listInstances',
        'getInstance',
        'createInstance',
        'updateInstance',
        'deleteInstance',
        'getMetrics',
        'getTables',
        'getPragmas',
        'getIntegrity',
        'triggerIntegrityCheck',
        'getLocks',
      ];

      for (const method of methods) {
        expect(typeof (controller as any)[method]).toBe('function');
      }
      expect(methods).toHaveLength(13);
    });
  });
});

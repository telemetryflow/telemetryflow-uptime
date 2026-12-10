import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { MssqlMonitoringController } from '../db-mssql/presentation/controllers/MssqlMonitoring.controller';
import { JwtAuthGuard } from '@/modules/auth/guards/jwt-auth.guard';
import { PermissionsGuard } from '@/modules/auth/guards/permissions.guard';

describe('MssqlMonitoringController', () => {
  let controller: MssqlMonitoringController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';
  const mockRequest = { user: { organizationId: SEED_ORG_ID } };
  const INSTANCE_ID = 'b0000000-0000-0000-0000-000000000001';
  const RULE_ID = 'c0000000-0000-0000-0000-000000000001';

  function getLastQuery(): any {
    return queryBus.execute.mock.calls[queryBus.execute.mock.calls.length - 1][0] as any;
  }

  function getLastCommand(): any {
    return commandBus.execute.mock.calls[commandBus.execute.mock.calls.length - 1][0] as any;
  }

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MssqlMonitoringController],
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

    controller = module.get<MssqlMonitoringController>(MssqlMonitoringController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('GET /db-monitoring/mssql/health', () => {
    it('should return health status', async () => {
      const result = await controller.health();
      expect(result).toEqual({
        status: 'ok',
        module: 'db-mssql',
        timestamp: expect.any(String),
      });
      expect(queryBus.execute).not.toHaveBeenCalled();
      expect(commandBus.execute).not.toHaveBeenCalled();
    });
  });

  describe('GET /db-monitoring/mssql/stats', () => {
    it('should call queryBus with GetMssqlInstanceStatsQuery', async () => {
      queryBus.execute.mockResolvedValue({ total: 5, healthy: 3 });
      const result = await controller.getStats(mockRequest as any);
      expect(queryBus.execute).toHaveBeenCalledTimes(1);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetMssqlInstanceStatsQuery');
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(result).toEqual({ total: 5, healthy: 3 });
    });
  });

  describe('GET /db-monitoring/mssql/instances', () => {
    it('should call queryBus with ListMssqlInstancesQuery using defaults', async () => {
      queryBus.execute.mockResolvedValue({ data: [], total: 0 });
      await controller.listInstances(mockRequest as any, {} as any);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('ListMssqlInstancesQuery');
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.page).toBeUndefined();
      expect(q.pageSize).toBeUndefined();
      expect(q.status).toBeUndefined();
      expect(q.edition).toBeUndefined();
      expect(q.search).toBeUndefined();
      expect(q.sortBy).toBeUndefined();
      expect(q.sortOrder).toBeUndefined();
    });

    it('should pass pagination, filter, and sort params', async () => {
      queryBus.execute.mockResolvedValue({ data: [], total: 0 });
      const dto = {
        page: '2',
        pageSize: '10',
        status: 'healthy',
        edition: 'Enterprise',
        search: 'prod',
        sortBy: 'name',
        sortOrder: 'ASC',
      };
      await controller.listInstances(mockRequest as any, dto as any);
      const q = getLastQuery();
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.page).toBe(2);
      expect(q.pageSize).toBe(10);
      expect(q.status).toBe('healthy');
      expect(q.edition).toBe('Enterprise');
      expect(q.search).toBe('prod');
      expect(q.sortBy).toBe('name');
      expect(q.sortOrder).toBe('ASC');
    });
  });

  describe('GET /db-monitoring/mssql/instances/:id', () => {
    it('should call queryBus with GetMssqlInstanceQuery', async () => {
      queryBus.execute.mockResolvedValue({ id: INSTANCE_ID, name: 'mssql-01' });
      await controller.getInstance(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetMssqlInstanceQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('POST /db-monitoring/mssql/instances', () => {
    it('should call commandBus with RegisterMssqlInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = {
        name: 'mssql-prod',
        host: '10.0.0.1',
        port: 1433,
        instanceName: 'SQLEXPRESS',
        authType: 'sql',
        username: 'sa',
        password: 'P@ssw0rd',
        domain: 'CORP',
        databaseName: 'master',
        encrypt: true,
        trustServerCertificate: false,
        tags: { env: 'prod' },
        collectionIntervalSeconds: 30,
        queryAnalyticsEnabled: true,
        indexMonitoringEnabled: true,
        agMonitoringEnabled: false,
        includeDatabases: ['master', 'tempdb'],
        excludeDatabases: ['model'],
      };
      await controller.registerInstance(mockRequest as any, dto as any);
      expect(commandBus.execute).toHaveBeenCalledTimes(1);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('RegisterMssqlInstanceCommand');
      expect(c.organizationId).toBe(SEED_ORG_ID);
      expect(c.name).toBe('mssql-prod');
      expect(c.host).toBe('10.0.0.1');
      expect(c.port).toBe(1433);
      expect(c.instanceName).toBe('SQLEXPRESS');
      expect(c.authType).toBe('sql');
      expect(c.username).toBe('sa');
      expect(c.password).toBe('P@ssw0rd');
      expect(c.domain).toBe('CORP');
      expect(c.databaseName).toBe('master');
      expect(c.encrypt).toBe(true);
      expect(c.trustServerCertificate).toBe(false);
      expect(c.tags).toEqual({ env: 'prod' });
      expect(c.collectionIntervalSeconds).toBe(30);
      expect(c.queryAnalyticsEnabled).toBe(true);
      expect(c.indexMonitoringEnabled).toBe(true);
      expect(c.agMonitoringEnabled).toBe(false);
      expect(c.includeDatabases).toEqual(['master', 'tempdb']);
      expect(c.excludeDatabases).toEqual(['model']);
    });

    it('should default port to 1433 when not provided', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = { name: 'mssql-min', host: '10.0.0.2' };
      await controller.registerInstance(mockRequest as any, dto as any);
      const c = getLastCommand();
      expect(c.port).toBe(1433);
    });
  });

  describe('PUT /db-monitoring/mssql/instances/:id', () => {
    it('should call commandBus with UpdateMssqlInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = {
        name: 'mssql-updated',
        displayName: 'MSSQL Production',
        host: '10.0.0.5',
        port: 1434,
        instanceName: 'MSSQLSERVER',
        authType: 'windows',
        username: 'admin',
        password: 'newpass',
        domain: 'NEWCORP',
        databaseName: 'prod_db',
        encrypt: false,
        trustServerCertificate: true,
        tags: { env: 'staging' },
        collectionIntervalSeconds: 60,
        queryAnalyticsEnabled: false,
        indexMonitoringEnabled: false,
        agMonitoringEnabled: true,
        includeDatabases: ['prod_db'],
        excludeDatabases: [],
      };
      await controller.updateInstance(mockRequest as any, INSTANCE_ID, dto as any);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('UpdateMssqlInstanceCommand');
      expect(c.id).toBe(INSTANCE_ID);
      expect(c.organizationId).toBe(SEED_ORG_ID);
      expect(c.name).toBe('mssql-updated');
      expect(c.displayName).toBe('MSSQL Production');
      expect(c.host).toBe('10.0.0.5');
      expect(c.port).toBe(1434);
      expect(c.instanceName).toBe('MSSQLSERVER');
      expect(c.authType).toBe('windows');
      expect(c.username).toBe('admin');
      expect(c.password).toBe('newpass');
      expect(c.domain).toBe('NEWCORP');
      expect(c.databaseName).toBe('prod_db');
      expect(c.encrypt).toBe(false);
      expect(c.trustServerCertificate).toBe(true);
      expect(c.tags).toEqual({ env: 'staging' });
      expect(c.collectionIntervalSeconds).toBe(60);
      expect(c.queryAnalyticsEnabled).toBe(false);
      expect(c.indexMonitoringEnabled).toBe(false);
      expect(c.agMonitoringEnabled).toBe(true);
      expect(c.includeDatabases).toEqual(['prod_db']);
      expect(c.excludeDatabases).toEqual([]);
    });

    it('should pass partial updates with undefined fields', async () => {
      commandBus.execute.mockResolvedValue({ id: INSTANCE_ID });
      const dto = { name: 'only-name' };
      await controller.updateInstance(mockRequest as any, INSTANCE_ID, dto as any);
      const c = getLastCommand();
      expect(c.name).toBe('only-name');
      expect(c.host).toBeUndefined();
      expect(c.port).toBeUndefined();
    });
  });

  describe('DELETE /db-monitoring/mssql/instances/:id', () => {
    it('should call commandBus with DeregisterMssqlInstanceCommand', async () => {
      commandBus.execute.mockResolvedValue(undefined);
      await controller.deleteInstance(mockRequest as any, INSTANCE_ID);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('DeregisterMssqlInstanceCommand');
      expect(c.id).toBe(INSTANCE_ID);
      expect(c.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('POST /db-monitoring/mssql/instances/:id/test', () => {
    it('should call commandBus with TestMssqlConnectionCommand', async () => {
      commandBus.execute.mockResolvedValue({ success: true, latencyMs: 12 });
      await controller.testConnection(mockRequest as any, INSTANCE_ID);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('TestMssqlConnectionCommand');
      expect(c.id).toBe(INSTANCE_ID);
      expect(c.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('GET /db-monitoring/mssql/instances/:id/metrics', () => {
    it('should call queryBus with GetMssqlInstanceMetricsQuery using defaults', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      await controller.getMetrics(mockRequest as any, INSTANCE_ID, {} as any);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetMssqlInstanceMetricsQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.metricNames).toEqual([]);
      expect(q.step).toBe(60);
      expect(q.timezone).toBeUndefined();
    });

    it('should parse metric_names, from, to, step, and timezone', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      const dto = {
        metric_names: 'cpu_usage,memory_usage',
        from: '2026-01-01T00:00:00Z',
        to: '2026-01-01T01:00:00Z',
        step: '1h',
        timezone: 'America/New_York',
      };
      await controller.getMetrics(mockRequest as any, INSTANCE_ID, dto as any);
      const q = getLastQuery();
      expect(q.metricNames).toEqual(['cpu_usage', 'memory_usage']);
      expect(q.from).toEqual(new Date('2026-01-01T00:00:00Z'));
      expect(q.to).toEqual(new Date('2026-01-01T01:00:00Z'));
      expect(q.step).toBe(3600);
      expect(q.timezone).toBe('America/New_York');
    });

    it('should parse step=1d as 86400', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      const dto = { step: '1d' };
      await controller.getMetrics(mockRequest as any, INSTANCE_ID, dto as any);
      const q = getLastQuery();
      expect(q.step).toBe(86400);
    });

    it('should parse numeric step values', async () => {
      queryBus.execute.mockResolvedValue({ metrics: [] });
      const dto = { step: '300' };
      await controller.getMetrics(mockRequest as any, INSTANCE_ID, dto as any);
      const q = getLastQuery();
      expect(q.step).toBe(300);
    });
  });

  describe('GET /db-monitoring/mssql/instances/:id/metrics/summary', () => {
    it('should call queryBus with GetMssqlInstanceMetricsSummaryQuery', async () => {
      queryBus.execute.mockResolvedValue({ cpu: 45, memory: 72 });
      await controller.getMetricsSummary(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetMssqlInstanceMetricsSummaryQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('GET /db-monitoring/mssql/instances/:id/queries', () => {
    it('should call queryBus with ListMssqlQueryStatsQuery using defaults', async () => {
      queryBus.execute.mockResolvedValue({ queries: [] });
      await controller.listQueryStats(mockRequest as any, INSTANCE_ID, {} as any);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('ListMssqlQueryStatsQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.sort).toBe('total_worker_time');
      expect(q.database).toBeUndefined();
      expect(q.page).toBeUndefined();
      expect(q.pageSize).toBeUndefined();
    });

    it('should pass from, to, sort, database, pagination', async () => {
      queryBus.execute.mockResolvedValue({ queries: [] });
      const dto = {
        from: '2026-06-01T00:00:00Z',
        to: '2026-06-11T00:00:00Z',
        sort: 'total_elapsed_time',
        database: 'master',
        page: '3',
        pageSize: '25',
      };
      await controller.listQueryStats(mockRequest as any, INSTANCE_ID, dto as any);
      const q = getLastQuery();
      expect(q.from).toEqual(new Date('2026-06-01T00:00:00Z'));
      expect(q.to).toEqual(new Date('2026-06-11T00:00:00Z'));
      expect(q.sort).toBe('total_elapsed_time');
      expect(q.database).toBe('master');
      expect(q.page).toBe(3);
      expect(q.pageSize).toBe(25);
    });
  });

  describe('GET /db-monitoring/mssql/instances/:id/queries/:queryHash', () => {
    it('should call queryBus with GetMssqlQueryDetailQuery', async () => {
      queryBus.execute.mockResolvedValue({ hash: 'abc123', calls: 500 });
      await controller.getQueryDetail(mockRequest as any, INSTANCE_ID, 'abc123');
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetMssqlQueryDetailQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.queryHash).toBe('abc123');
    });

    it('should decode URI-encoded query hash', async () => {
      queryBus.execute.mockResolvedValue({});
      await controller.getQueryDetail(
        mockRequest as any,
        INSTANCE_ID,
        'select%20%2A%20from%20users',
        '2026-01-01T00:00:00Z',
        '2026-01-02T00:00:00Z',
      );
      const q = getLastQuery();
      expect(q.queryHash).toBe('select * from users');
      expect(q.from).toEqual(new Date('2026-01-01T00:00:00Z'));
      expect(q.to).toEqual(new Date('2026-01-02T00:00:00Z'));
    });

    it('should use default time range when from/to not provided', async () => {
      queryBus.execute.mockResolvedValue({});
      await controller.getQueryDetail(mockRequest as any, INSTANCE_ID, 'abc');
      const q = getLastQuery();
      expect(q.from).toBeInstanceOf(Date);
      expect(q.to).toBeInstanceOf(Date);
    });
  });

  describe('GET /db-monitoring/mssql/instances/:id/waits', () => {
    it('should call queryBus with GetMssqlWaitStatsQuery using defaults', async () => {
      queryBus.execute.mockResolvedValue({ waits: [] });
      await controller.getWaitStats(mockRequest as any, INSTANCE_ID, {} as any);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetMssqlWaitStatsQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.categories).toBeUndefined();
    });

    it('should parse from, to, and categories', async () => {
      queryBus.execute.mockResolvedValue({ waits: [] });
      const dto = {
        from: '2026-06-10T00:00:00Z',
        to: '2026-06-11T00:00:00Z',
        categories: 'PAGEIOLATCH,WRITELOG',
      };
      await controller.getWaitStats(mockRequest as any, INSTANCE_ID, dto as any);
      const q = getLastQuery();
      expect(q.from).toEqual(new Date('2026-06-10T00:00:00Z'));
      expect(q.to).toEqual(new Date('2026-06-11T00:00:00Z'));
      expect(q.categories).toEqual(['PAGEIOLATCH', 'WRITELOG']);
    });
  });

  describe('GET /db-monitoring/mssql/instances/:id/waits/trend', () => {
    it('should call queryBus with GetMssqlWaitStatsTrendQuery', async () => {
      queryBus.execute.mockResolvedValue({ trend: [] });
      const dto = {
        from: '2026-06-01T00:00:00Z',
        to: '2026-06-10T00:00:00Z',
        categories: 'LCK_M_S',
      };
      await controller.getWaitStatsTrend(mockRequest as any, INSTANCE_ID, dto as any);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('GetMssqlWaitStatsTrendQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
      expect(q.from).toEqual(new Date('2026-06-01T00:00:00Z'));
      expect(q.to).toEqual(new Date('2026-06-10T00:00:00Z'));
      expect(q.categories).toEqual(['LCK_M_S']);
    });

    it('should use default time range when no query params', async () => {
      queryBus.execute.mockResolvedValue({ trend: [] });
      await controller.getWaitStatsTrend(mockRequest as any, INSTANCE_ID, {} as any);
      const q = getLastQuery();
      expect(q.from).toBeInstanceOf(Date);
      expect(q.to).toBeInstanceOf(Date);
      expect(q.categories).toBeUndefined();
    });
  });

  describe('GET /db-monitoring/mssql/instances/:id/rules', () => {
    it('should call queryBus with ListMonitoringRulesQuery', async () => {
      queryBus.execute.mockResolvedValue({ rules: [] });
      await controller.listRules(mockRequest as any, INSTANCE_ID);
      const q = getLastQuery();
      expect(q.constructor.name).toBe('ListMonitoringRulesQuery');
      expect(q.instanceId).toBe(INSTANCE_ID);
      expect(q.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('POST /db-monitoring/mssql/instances/:id/rules', () => {
    it('should call commandBus with CreateMonitoringRuleCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: RULE_ID });
      const dto = {
        metricName: 'cpu_usage',
        operator: 'gt',
        threshold: 90,
        durationSeconds: 300,
        severity: 'critical',
        enabled: true,
        notificationChannelIds: ['ch-001', 'ch-002'],
        cooldownSeconds: 600,
      };
      await controller.createRule(mockRequest as any, INSTANCE_ID, dto as any);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('CreateMonitoringRuleCommand');
      expect(c.instanceId).toBe(INSTANCE_ID);
      expect(c.organizationId).toBe(SEED_ORG_ID);
      expect(c.metricName).toBe('cpu_usage');
      expect(c.operator).toBe('gt');
      expect(c.threshold).toBe(90);
      expect(c.durationSeconds).toBe(300);
      expect(c.severity).toBe('critical');
      expect(c.enabled).toBe(true);
      expect(c.notificationChannelIds).toEqual(['ch-001', 'ch-002']);
      expect(c.cooldownSeconds).toBe(600);
    });
  });

  describe('PUT /db-monitoring/mssql/rules/:ruleId', () => {
    it('should call commandBus with UpdateMonitoringRuleCommand', async () => {
      commandBus.execute.mockResolvedValue({ id: RULE_ID });
      const dto = {
        metricName: 'memory_usage',
        operator: 'gte',
        threshold: 85,
        durationSeconds: 120,
        severity: 'warning',
        enabled: false,
        notificationChannelIds: ['ch-003'],
        cooldownSeconds: 300,
      };
      await controller.updateRule(mockRequest as any, RULE_ID, dto as any);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('UpdateMonitoringRuleCommand');
      expect(c.id).toBe(RULE_ID);
      expect(c.organizationId).toBe(SEED_ORG_ID);
      expect(c.metricName).toBe('memory_usage');
      expect(c.operator).toBe('gte');
      expect(c.threshold).toBe(85);
      expect(c.durationSeconds).toBe(120);
      expect(c.severity).toBe('warning');
      expect(c.enabled).toBe(false);
      expect(c.notificationChannelIds).toEqual(['ch-003']);
      expect(c.cooldownSeconds).toBe(300);
    });

    it('should pass partial update fields', async () => {
      commandBus.execute.mockResolvedValue({ id: RULE_ID });
      const dto = { threshold: 95 };
      await controller.updateRule(mockRequest as any, RULE_ID, dto as any);
      const c = getLastCommand();
      expect(c.threshold).toBe(95);
      expect(c.metricName).toBeUndefined();
    });
  });

  describe('DELETE /db-monitoring/mssql/rules/:ruleId', () => {
    it('should call commandBus with DeleteMonitoringRuleCommand', async () => {
      commandBus.execute.mockResolvedValue(undefined);
      await controller.deleteRule(mockRequest as any, RULE_ID);
      const c = getLastCommand();
      expect(c.constructor.name).toBe('DeleteMonitoringRuleCommand');
      expect(c.id).toBe(RULE_ID);
      expect(c.organizationId).toBe(SEED_ORG_ID);
    });
  });

  describe('endpoint completeness', () => {
    it('should have all 18 endpoint methods defined', () => {
      const methods = [
        'health',
        'getStats',
        'listInstances',
        'getInstance',
        'registerInstance',
        'updateInstance',
        'deleteInstance',
        'testConnection',
        'getMetrics',
        'getMetricsSummary',
        'listQueryStats',
        'getQueryDetail',
        'getWaitStats',
        'getWaitStatsTrend',
        'listRules',
        'createRule',
        'updateRule',
        'deleteRule',
      ];

      for (const method of methods) {
        expect(typeof (controller as any)[method]).toBe('function');
      }
      expect(methods).toHaveLength(18);
    });
  });
});

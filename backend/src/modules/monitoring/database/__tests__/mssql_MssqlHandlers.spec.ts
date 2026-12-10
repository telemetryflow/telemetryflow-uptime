import {
  RegisterMssqlInstanceHandler,
  UpdateMssqlInstanceHandler,
  DeregisterMssqlInstanceHandler,
  TestMssqlConnectionHandler,
  CreateMonitoringRuleHandler,
  UpdateMonitoringRuleHandler,
  DeleteMonitoringRuleHandler,
  GetMssqlInstanceHandler,
  ListMssqlInstancesHandler,
  GetMssqlInstanceMetricsHandler,
  GetMssqlInstanceMetricsSummaryHandler,
  ListMssqlQueryStatsHandler,
  GetMssqlQueryDetailHandler,
  GetMssqlWaitStatsHandler,
  GetMssqlWaitStatsTrendHandler,
  GetMssqlInstanceStatsHandler,
  ListMonitoringRulesHandler,
} from '../db-mssql/application/handlers/handlers';
import {
  RegisterMssqlInstanceCommand,
  UpdateMssqlInstanceCommand,
  DeregisterMssqlInstanceCommand,
  TestMssqlConnectionCommand,
  CreateMonitoringRuleCommand,
  UpdateMonitoringRuleCommand,
  DeleteMonitoringRuleCommand,
} from '../db-mssql/application/commands/index';
import {
  GetMssqlInstanceQuery,
  ListMssqlInstancesQuery,
  GetMssqlInstanceMetricsQuery,
  GetMssqlInstanceMetricsSummaryQuery,
  ListMssqlQueryStatsQuery,
  GetMssqlQueryDetailQuery,
  GetMssqlWaitStatsQuery,
  GetMssqlWaitStatsTrendQuery,
  GetMssqlInstanceStatsQuery,
  ListMonitoringRulesQuery,
} from '../db-mssql/application/queries/index';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

function createInstanceRepo() {
  return {
    findById: jest.fn(),
    findByHostPortInstance: jest.fn(),
    findAll: jest.fn(),
    save: jest.fn(),
    softDelete: jest.fn(),
    countByStatus: jest.fn(),
  };
}

function createRuleRepo() {
  return {
    findById: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    findByInstanceId: jest.fn(),
  };
}

function createMetricsRepo() {
  return {
    queryMetrics: jest.fn(),
    getLatestMetrics: jest.fn(),
  };
}

function createQueryRepo() {
  return {
    listQueryStats: jest.fn(),
    getQueryDetail: jest.fn(),
  };
}

function createWaitRepo() {
  return {
    getWaitStats: jest.fn(),
    getWaitStatsByCategory: jest.fn(),
    getWaitStatsTrend: jest.fn(),
  };
}

describe('RegisterMssqlInstanceHandler', () => {
  let handler: RegisterMssqlInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new RegisterMssqlInstanceHandler(instanceRepo as any);
  });

  it('should register a new instance with defaults', async () => {
    instanceRepo.findByHostPortInstance.mockResolvedValue(null);
    const saved = { id: 'mssql-001' };
    instanceRepo.save.mockResolvedValue(saved);

    const cmd = new RegisterMssqlInstanceCommand(
      ORG_ID, 'mssql-prod', '10.0.0.2', 1433,
    );

    const result = await handler.execute(cmd);

    expect(instanceRepo.findByHostPortInstance).toHaveBeenCalledWith(
      ORG_ID, '10.0.0.2', 1433, undefined,
    );
    expect(instanceRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'mssql-prod',
        host: '10.0.0.2',
        port: 1433,
        authType: 'sql_server',
        databaseName: 'master',
        encrypt: true,
        trustServerCertificate: false,
        organizationId: ORG_ID,
        tags: {},
        collectionIntervalSeconds: 10,
        queryAnalyticsEnabled: true,
        indexMonitoringEnabled: true,
        agMonitoringEnabled: true,
      }),
    );
    expect(result).toEqual(saved);
  });

  it('should throw when instance already exists', async () => {
    instanceRepo.findByHostPortInstance.mockResolvedValue({ id: 'existing' });

    const cmd = new RegisterMssqlInstanceCommand(
      ORG_ID, 'mssql-prod', '10.0.0.2', 1433,
    );

    await expect(handler.execute(cmd)).rejects.toThrow('already exists');
  });

  it('should use provided optional fields', async () => {
    instanceRepo.findByHostPortInstance.mockResolvedValue(null);
    instanceRepo.save.mockResolvedValue({ id: 'mssql-002' });

    const cmd = new RegisterMssqlInstanceCommand(
      ORG_ID, 'named', '10.0.0.2', 1433, 'SQLEXPRESS',
      'windows_ntlm', 'admin', 'pass', 'CORP', 'mydb',
      false, true, { env: 'prod' }, 30, false, false, false,
      ['db1', 'db2'], ['db3'],
    );

    await handler.execute(cmd);

    expect(instanceRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        instanceName: 'SQLEXPRESS',
        authType: 'windows_ntlm',
        username: 'admin',
        encryptedPassword: 'pass',
        domain: 'CORP',
        databaseName: 'mydb',
        encrypt: false,
        trustServerCertificate: true,
        tags: { env: 'prod' },
        collectionIntervalSeconds: 30,
        queryAnalyticsEnabled: false,
        indexMonitoringEnabled: false,
        agMonitoringEnabled: false,
        includeDatabases: ['db1', 'db2'],
        excludeDatabases: ['db3'],
      }),
    );
  });

  it('should include instanceName in error message when existing', async () => {
    instanceRepo.findByHostPortInstance.mockResolvedValue({ id: 'existing' });

    const cmd = new RegisterMssqlInstanceCommand(
      ORG_ID, 'mssql', '10.0.0.2', 1433, 'INST',
    );

    await expect(handler.execute(cmd)).rejects.toThrow('10.0.0.2:1433\\INST');
  });
});

describe('UpdateMssqlInstanceHandler', () => {
  let handler: UpdateMssqlInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new UpdateMssqlInstanceHandler(instanceRepo as any);
  });

  it('should update all provided fields', async () => {
    const instance: any = {
      id: 'mssql-001',
      name: 'old',
      host: 'old-host',
      port: 1433,
      displayName: 'Old Display',
      instanceName: 'SQLEXPRESS',
      authType: 'sql_server',
      username: 'sa',
      encryptedPassword: 'old',
      domain: 'OLD',
      databaseName: 'master',
      encrypt: true,
      trustServerCertificate: false,
      tags: {},
      collectionIntervalSeconds: 10,
      queryAnalyticsEnabled: true,
      indexMonitoringEnabled: true,
      agMonitoringEnabled: true,
      includeDatabases: null,
      excludeDatabases: null,
    };
    instanceRepo.findById.mockResolvedValue(instance);
    instanceRepo.save.mockResolvedValue(instance);

    const cmd = new UpdateMssqlInstanceCommand(
      'mssql-001', ORG_ID, 'new-name', 'New Display', 'new-host', 1434,
      'NEW_INST', 'windows_ntlm', 'newuser', 'newpass', 'NEWDOM',
      'newdb', false, true, { env: 'staging' }, 60, false, false, false,
      ['a', 'b'], ['c'],
    );

    const result = await handler.execute(cmd);

    expect(instance.name).toBe('new-name');
    expect(instance.displayName).toBe('New Display');
    expect(instance.host).toBe('new-host');
    expect(instance.port).toBe(1434);
    expect(instance.instanceName).toBe('NEW_INST');
    expect(instance.authType).toBe('windows_ntlm');
    expect(instance.username).toBe('newuser');
    expect(instance.encryptedPassword).toBe('newpass');
    expect(instance.domain).toBe('NEWDOM');
    expect(instance.databaseName).toBe('newdb');
    expect(instance.encrypt).toBe(false);
    expect(instance.trustServerCertificate).toBe(true);
    expect(instance.tags).toEqual({ env: 'staging' });
    expect(instance.collectionIntervalSeconds).toBe(60);
    expect(instance.queryAnalyticsEnabled).toBe(false);
    expect(instance.indexMonitoringEnabled).toBe(false);
    expect(instance.agMonitoringEnabled).toBe(false);
    expect(instance.includeDatabases).toEqual(['a', 'b']);
    expect(instance.excludeDatabases).toEqual(['c']);
    expect(instanceRepo.save).toHaveBeenCalledWith(instance);
    expect(result).toEqual(instance);
  });

  it('should throw when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const cmd = new UpdateMssqlInstanceCommand('mssql-999', ORG_ID);

    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });

  it('should not modify fields when undefined', async () => {
    const instance: any = { id: 'mssql-001', name: 'orig', host: 'orig-host' };
    instanceRepo.findById.mockResolvedValue(instance);
    instanceRepo.save.mockResolvedValue(instance);

    const cmd = new UpdateMssqlInstanceCommand('mssql-001', ORG_ID);

    await handler.execute(cmd);

    expect(instance.name).toBe('orig');
    expect(instance.host).toBe('orig-host');
  });
});

describe('DeregisterMssqlInstanceHandler', () => {
  let handler: DeregisterMssqlInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new DeregisterMssqlInstanceHandler(instanceRepo as any);
  });

  it('should soft-delete existing instance', async () => {
    instanceRepo.softDelete.mockResolvedValue(true);

    const cmd = new DeregisterMssqlInstanceCommand('mssql-001', ORG_ID);
    const result = await handler.execute(cmd);

    expect(instanceRepo.softDelete).toHaveBeenCalledWith('mssql-001', ORG_ID);
    expect(result).toEqual({ id: 'mssql-001', deleted: true });
  });

  it('should throw when instance not found', async () => {
    instanceRepo.softDelete.mockResolvedValue(false);

    const cmd = new DeregisterMssqlInstanceCommand('mssql-999', ORG_ID);
    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });
});

describe('TestMssqlConnectionHandler', () => {
  let handler: TestMssqlConnectionHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new TestMssqlConnectionHandler(instanceRepo as any);
  });

  it('should return success result for existing instance', async () => {
    instanceRepo.findById.mockResolvedValue({
      id: 'mssql-001',
      host: '10.0.0.2',
      port: 1433,
      edition: 'Enterprise',
      productVersion: '16.0',
    });

    const cmd = new TestMssqlConnectionCommand('mssql-001', ORG_ID);
    const result = await handler.execute(cmd);

    expect(result).toEqual({
      success: true,
      host: '10.0.0.2',
      port: 1433,
      message: 'Connection test simulated (actual connectivity requires agent-side execution)',
      edition: 'Enterprise',
      productVersion: '16.0',
    });
  });

  it('should throw when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const cmd = new TestMssqlConnectionCommand('mssql-999', ORG_ID);
    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });
});

describe('CreateMonitoringRuleHandler', () => {
  let handler: CreateMonitoringRuleHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;
  let ruleRepo: ReturnType<typeof createRuleRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    ruleRepo = createRuleRepo();
    handler = new CreateMonitoringRuleHandler(instanceRepo as any, ruleRepo as any);
  });

  it('should create rule for existing instance', async () => {
    instanceRepo.findById.mockResolvedValue({ id: 'mssql-001' });
    const savedRule = { id: 'rule-001' };
    ruleRepo.save.mockResolvedValue(savedRule);

    const cmd = new CreateMonitoringRuleCommand(
      'mssql-001', ORG_ID, 'cpu_usage', 'gt', 80,
      120, 'critical', false, ['ch-1'], 600,
    );

    const result = await handler.execute(cmd);

    expect(instanceRepo.findById).toHaveBeenCalledWith('mssql-001', ORG_ID);
    expect(ruleRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        instanceId: 'mssql-001',
        metricName: 'cpu_usage',
        operator: 'gt',
        threshold: 80,
        durationSeconds: 120,
        severity: 'critical',
        enabled: false,
        notificationChannelIds: ['ch-1'],
        cooldownSeconds: 600,
        organizationId: ORG_ID,
      }),
    );
    expect(result).toEqual(savedRule);
  });

  it('should throw when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const cmd = new CreateMonitoringRuleCommand(
      'mssql-999', ORG_ID, 'cpu', 'gt', 80,
    );

    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });

  it('should use defaults for optional fields', async () => {
    instanceRepo.findById.mockResolvedValue({ id: 'mssql-001' });
    ruleRepo.save.mockResolvedValue({ id: 'rule-001' });

    const cmd = new CreateMonitoringRuleCommand(
      'mssql-001', ORG_ID, 'cpu', 'gt', 90,
    );

    await handler.execute(cmd);

    expect(ruleRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        durationSeconds: 60,
        severity: 'warning',
        enabled: true,
        notificationChannelIds: [],
        cooldownSeconds: 300,
      }),
    );
  });
});

describe('UpdateMonitoringRuleHandler', () => {
  let handler: UpdateMonitoringRuleHandler;
  let ruleRepo: ReturnType<typeof createRuleRepo>;

  beforeEach(() => {
    ruleRepo = createRuleRepo();
    handler = new UpdateMonitoringRuleHandler(ruleRepo as any);
  });

  it('should update rule fields', async () => {
    const rule: any = { id: 'rule-001', metricName: 'old', threshold: 50 };
    ruleRepo.findById.mockResolvedValue(rule);
    ruleRepo.save.mockResolvedValue(rule);

    const cmd = new UpdateMonitoringRuleCommand(
      'rule-001', ORG_ID, 'new_metric', 'lt', 30, 120, 'info', false, ['ch-2'], 180,
    );

    const result = await handler.execute(cmd);

    expect(rule.metricName).toBe('new_metric');
    expect(rule.operator).toBe('lt');
    expect(rule.threshold).toBe(30);
    expect(rule.durationSeconds).toBe(120);
    expect(rule.severity).toBe('info');
    expect(rule.enabled).toBe(false);
    expect(rule.notificationChannelIds).toEqual(['ch-2']);
    expect(rule.cooldownSeconds).toBe(180);
    expect(result).toEqual(rule);
  });

  it('should throw when rule not found', async () => {
    ruleRepo.findById.mockResolvedValue(null);

    const cmd = new UpdateMonitoringRuleCommand('rule-999', ORG_ID);

    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });
});

describe('DeleteMonitoringRuleHandler', () => {
  let handler: DeleteMonitoringRuleHandler;
  let ruleRepo: ReturnType<typeof createRuleRepo>;

  beforeEach(() => {
    ruleRepo = createRuleRepo();
    handler = new DeleteMonitoringRuleHandler(ruleRepo as any);
  });

  it('should delete existing rule', async () => {
    ruleRepo.delete.mockResolvedValue(true);

    const cmd = new DeleteMonitoringRuleCommand('rule-001', ORG_ID);
    const result = await handler.execute(cmd);

    expect(ruleRepo.delete).toHaveBeenCalledWith('rule-001', ORG_ID);
    expect(result).toEqual({ id: 'rule-001', deleted: true });
  });

  it('should throw when rule not found', async () => {
    ruleRepo.delete.mockResolvedValue(false);

    const cmd = new DeleteMonitoringRuleCommand('rule-999', ORG_ID);
    await expect(handler.execute(cmd)).rejects.toThrow('not found');
  });
});

describe('GetMssqlInstanceHandler', () => {
  let handler: GetMssqlInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new GetMssqlInstanceHandler(instanceRepo as any);
  });

  it('should return instance by id', async () => {
    const instance = { id: 'mssql-001', name: 'prod' };
    instanceRepo.findById.mockResolvedValue(instance);

    const query = new GetMssqlInstanceQuery('mssql-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual(instance);
    expect(instanceRepo.findById).toHaveBeenCalledWith('mssql-001', ORG_ID);
  });

  it('should return null when not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const query = new GetMssqlInstanceQuery('mssql-999', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toBeNull();
  });
});

describe('ListMssqlInstancesHandler', () => {
  let handler: ListMssqlInstancesHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new ListMssqlInstancesHandler(instanceRepo as any);
  });

  it('should return paginated results', async () => {
    const instances = [{ id: 'mssql-001' }, { id: 'mssql-002' }];
    instanceRepo.findAll.mockResolvedValue({ instances, total: 25 });

    const query = new ListMssqlInstancesQuery(ORG_ID, 2, 10);
    const result = await handler.execute(query);

    expect(result).toEqual({
      data: instances,
      total: 25,
      page: 2,
      limit: 10,
      totalPages: 3,
    });
  });

  it('should use default pagination', async () => {
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 0 });

    const query = new ListMssqlInstancesQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.totalPages).toBe(0);
  });

  it('should pass filter options to repo', async () => {
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 0 });

    const query = new ListMssqlInstancesQuery(
      ORG_ID, 1, 5, 'online', 'Enterprise', 'prod', 'name', 'ASC',
    );

    await handler.execute(query);

    expect(instanceRepo.findAll).toHaveBeenCalledWith(ORG_ID, {
      status: 'online',
      edition: 'Enterprise',
      search: 'prod',
      page: 1,
      pageSize: 5,
      sortBy: 'name',
      sortOrder: 'ASC',
    });
  });
});

describe('GetMssqlInstanceMetricsHandler', () => {
  let handler: GetMssqlInstanceMetricsHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new GetMssqlInstanceMetricsHandler(metricsRepo as any);
  });

  it('should select raw table for step < 300', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-01T01:00:00Z');
    const query = new GetMssqlInstanceMetricsQuery('mssql-001', ORG_ID, ['cpu'], from, to, 60);

    const result = await handler.execute(query);

    expect(result.table).toBe('db_mssql_metrics');
  });

  it('should select 1m table for step >= 300', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-01T01:00:00Z');
    const query = new GetMssqlInstanceMetricsQuery('mssql-001', ORG_ID, ['cpu'], from, to, 300);

    const result = await handler.execute(query);
    expect(result.table).toBe('db_mssql_metrics_1m');
  });

  it('should select 1h table for step >= 3600', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new GetMssqlInstanceMetricsQuery('mssql-001', ORG_ID, ['cpu'], from, to, 3600);

    const result = await handler.execute(query);
    expect(result.table).toBe('db_mssql_metrics_1h');
  });

  it('should select 1d table for step >= 86400', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-02-01T00:00:00Z');
    const query = new GetMssqlInstanceMetricsQuery('mssql-001', ORG_ID, ['cpu'], from, to, 86400);

    const result = await handler.execute(query);
    expect(result.table).toBe('db_mssql_metrics_1d');
  });

  it('should return time series response', async () => {
    const series = [{ timestamp: '2026-01-01', value: 50 }];
    metricsRepo.queryMetrics.mockResolvedValue(series);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-01T01:00:00Z');
    const query = new GetMssqlInstanceMetricsQuery('mssql-001', ORG_ID, ['cpu'], from, to, 60);

    const result = await handler.execute(query);

    expect(result.instanceId).toBe('mssql-001');
    expect(result.series).toEqual(series);
    expect(result.from).toBe(from.toISOString());
    expect(result.to).toBe(to.toISOString());
    expect(result.step).toBe(60);
  });
});

describe('GetMssqlInstanceMetricsSummaryHandler', () => {
  let handler: GetMssqlInstanceMetricsSummaryHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    metricsRepo = createMetricsRepo();
    handler = new GetMssqlInstanceMetricsSummaryHandler(
      instanceRepo as any,
      metricsRepo as any,
    );
  });

  it('should return instance with latest metrics', async () => {
    const instance = { id: 'mssql-001', name: 'prod' };
    const latest = { cpu: 50, mem: 80 };
    instanceRepo.findById.mockResolvedValue(instance);
    metricsRepo.getLatestMetrics.mockResolvedValue(latest);

    const query = new GetMssqlInstanceMetricsSummaryQuery('mssql-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual({ ...instance, latestMetrics: latest });
    expect(metricsRepo.getLatestMetrics).toHaveBeenCalledWith(
      'mssql-001', ORG_ID,
      [
        'db.mssql.batch_requests_per_sec',
        'db.mssql.page_life_expectancy',
        'db.mssql.buffer_cache_hit_ratio',
        'db.mssql.user_connections',
        'db.mssql.deadlocks_per_sec',
        'db.mssql.sql_compilations_per_sec',
      ],
    );
  });

  it('should return null when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const query = new GetMssqlInstanceMetricsSummaryQuery('mssql-999', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toBeNull();
  });
});

describe('ListMssqlQueryStatsHandler', () => {
  let handler: ListMssqlQueryStatsHandler;
  let queryRepo: ReturnType<typeof createQueryRepo>;

  beforeEach(() => {
    queryRepo = createQueryRepo();
    handler = new ListMssqlQueryStatsHandler(queryRepo as any);
  });

  it('should return paginated query stats', async () => {
    const stats = [{ queryHash: 'hash-1', totalWorkerTime: 1000 }];
    queryRepo.listQueryStats.mockResolvedValue(stats);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new ListMssqlQueryStatsQuery('mssql-001', ORG_ID, from, to, 'total_worker_time');

    const result = await handler.execute(query);

    expect(result.data).toEqual(stats);
    expect(result.total).toBe(1);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(50);
    expect(queryRepo.listQueryStats).toHaveBeenCalledWith(
      expect.objectContaining({
        instanceId: 'mssql-001',
        organizationId: ORG_ID,
        sort: 'total_worker_time',
        limit: 50,
      }),
    );
  });

  it('should pass database filter and custom pagination', async () => {
    queryRepo.listQueryStats.mockResolvedValue([]);

    const from = new Date();
    const to = new Date();
    const query = new ListMssqlQueryStatsQuery(
      'mssql-001', ORG_ID, from, to, 'total_worker_time', 'mydb', 3, 10,
    );

    const result = await handler.execute(query);

    expect(queryRepo.listQueryStats).toHaveBeenCalledWith(
      expect.objectContaining({ database: 'mydb', limit: 10 }),
    );
    expect(result.page).toBe(3);
    expect(result.limit).toBe(10);
  });
});

describe('GetMssqlQueryDetailHandler', () => {
  let handler: GetMssqlQueryDetailHandler;
  let queryRepo: ReturnType<typeof createQueryRepo>;

  beforeEach(() => {
    queryRepo = createQueryRepo();
    handler = new GetMssqlQueryDetailHandler(queryRepo as any);
  });

  it('should return query detail', async () => {
    const detail = { queryHash: 'hash-1', sql: 'SELECT *' };
    queryRepo.getQueryDetail.mockResolvedValue(detail);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new GetMssqlQueryDetailQuery('mssql-001', ORG_ID, 'hash-1', from, to);

    const result = await handler.execute(query);

    expect(result).toEqual(detail);
    expect(queryRepo.getQueryDetail).toHaveBeenCalledWith({
      instanceId: 'mssql-001',
      organizationId: ORG_ID,
      queryHash: 'hash-1',
      from,
      to,
    });
  });
});

describe('GetMssqlWaitStatsHandler', () => {
  let handler: GetMssqlWaitStatsHandler;
  let waitRepo: ReturnType<typeof createWaitRepo>;

  beforeEach(() => {
    waitRepo = createWaitRepo();
    handler = new GetMssqlWaitStatsHandler(waitRepo as any);
  });

  it('should return stats and byCategory', async () => {
    const stats = [{ waitType: 'PAGEIOLATCH', waitTimeMs: 500 }];
    const byCategory = [{ category: 'IO', totalTimeMs: 1000 }];
    waitRepo.getWaitStats.mockResolvedValue(stats);
    waitRepo.getWaitStatsByCategory.mockResolvedValue(byCategory);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new GetMssqlWaitStatsQuery('mssql-001', ORG_ID, from, to, ['IO']);

    const result = await handler.execute(query);

    expect(result).toEqual({ stats, byCategory });
    expect(waitRepo.getWaitStats).toHaveBeenCalledWith(
      expect.objectContaining({ categories: ['IO'] }),
    );
    expect(waitRepo.getWaitStatsByCategory).toHaveBeenCalledWith(
      expect.objectContaining({ instanceId: 'mssql-001' }),
    );
  });

  it('should pass undefined categories when not provided', async () => {
    waitRepo.getWaitStats.mockResolvedValue([]);
    waitRepo.getWaitStatsByCategory.mockResolvedValue([]);

    const from = new Date();
    const to = new Date();
    const query = new GetMssqlWaitStatsQuery('mssql-001', ORG_ID, from, to);

    await handler.execute(query);

    expect(waitRepo.getWaitStats).toHaveBeenCalledWith(
      expect.objectContaining({ categories: undefined }),
    );
  });
});

describe('GetMssqlWaitStatsTrendHandler', () => {
  let handler: GetMssqlWaitStatsTrendHandler;
  let waitRepo: ReturnType<typeof createWaitRepo>;

  beforeEach(() => {
    waitRepo = createWaitRepo();
    handler = new GetMssqlWaitStatsTrendHandler(waitRepo as any);
  });

  it('should return wait stats trend', async () => {
    const trend = [{ timestamp: '2026-01-01', waitTimeMs: 200 }];
    waitRepo.getWaitStatsTrend.mockResolvedValue(trend);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    const query = new GetMssqlWaitStatsTrendQuery('mssql-001', ORG_ID, from, to, ['IO']);

    const result = await handler.execute(query);

    expect(result).toEqual(trend);
    expect(waitRepo.getWaitStatsTrend).toHaveBeenCalledWith({
      instanceId: 'mssql-001',
      organizationId: ORG_ID,
      from,
      to,
      categories: ['IO'],
    });
  });
});

describe('GetMssqlInstanceStatsHandler', () => {
  let handler: GetMssqlInstanceStatsHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new GetMssqlInstanceStatsHandler(instanceRepo as any);
  });

  it('should return instance stats', async () => {
    instanceRepo.countByStatus.mockResolvedValue({
      online: 5,
      offline: 2,
      degraded: 1,
      unknown: 3,
    });
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 11 });

    const query = new GetMssqlInstanceStatsQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual({
      totalInstances: 11,
      onlineInstances: 5,
      offlineInstances: 2,
      degradedInstances: 1,
      unknownInstances: 3,
    });
  });

  it('should default to 0 for missing status counts', async () => {
    instanceRepo.countByStatus.mockResolvedValue({});
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 0 });

    const query = new GetMssqlInstanceStatsQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual({
      totalInstances: 0,
      onlineInstances: 0,
      offlineInstances: 0,
      degradedInstances: 0,
      unknownInstances: 0,
    });
  });
});

describe('ListMonitoringRulesHandler', () => {
  let handler: ListMonitoringRulesHandler;
  let ruleRepo: ReturnType<typeof createRuleRepo>;

  beforeEach(() => {
    ruleRepo = createRuleRepo();
    handler = new ListMonitoringRulesHandler(ruleRepo as any);
  });

  it('should return rules for instance', async () => {
    const rules = [{ id: 'rule-001', metricName: 'cpu' }];
    ruleRepo.findByInstanceId.mockResolvedValue(rules);

    const query = new ListMonitoringRulesQuery('mssql-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual(rules);
    expect(ruleRepo.findByInstanceId).toHaveBeenCalledWith('mssql-001', ORG_ID);
  });

  it('should return empty array when no rules', async () => {
    ruleRepo.findByInstanceId.mockResolvedValue([]);

    const query = new ListMonitoringRulesQuery('mssql-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual([]);
  });
});

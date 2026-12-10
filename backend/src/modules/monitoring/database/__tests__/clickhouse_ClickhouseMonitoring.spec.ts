import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import { ClickhouseMonitoringController } from '../db-clickhouse/presentation/controllers/ClickhouseMonitoring.controller';
import { CreateClickHouseInstanceCommand } from '../db-clickhouse/application/commands/create-clickhouse-instance.command';
import { UpdateClickHouseInstanceCommand } from '../db-clickhouse/application/commands/update-clickhouse-instance.command';
import { DeleteClickHouseInstanceCommand } from '../db-clickhouse/application/commands/delete-clickhouse-instance.command';
import { QueryClickHouseInstancesQuery } from '../db-clickhouse/application/queries/query-clickhouse-instances.query';
import { QueryClickHouseMetricsQuery } from '../db-clickhouse/application/queries/query-clickhouse-metrics.query';
import { QueryClickHouseMetricsHandler } from '../db-clickhouse/application/queries/query-clickhouse-metrics.handler';

function mockReq(orgId: string) {
  return { user: { organizationId: orgId } };
}

// ─── Controller tests ──────────────────────────────────────────────────────────

describe('ClickhouseMonitoringController', () => {
  let controller: ClickhouseMonitoringController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  const orgId = 'a0000000-0000-0000-0000-000000000001';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ClickhouseMonitoringController],
      providers: [
        { provide: CommandBus, useValue: { execute: jest.fn() } },
        { provide: QueryBus, useValue: { execute: jest.fn() } },
      ],
    }).compile();

    controller = module.get<ClickhouseMonitoringController>(ClickhouseMonitoringController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should create an instance', async () => {
    const dto = { name: 'ch-prod', host: 'ch.internal', httpPort: 8123, nativePort: 9000, clusterName: 'prod-cluster' };
    const expected = { id: 'inst-001' };
    commandBus.execute.mockResolvedValue(expected);

    const result = await controller.createInstance(mockReq(orgId), dto);
    expect(commandBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'ch-prod', host: 'ch.internal', organizationId: orgId }),
    );
    expect(result).toEqual(expected);
  });

  it('should list instances with pagination', async () => {
    const expected = { data: [], total: 0, page: 1, limit: 20, totalPages: 0 };
    queryBus.execute.mockResolvedValue(expected);

    const result = await controller.listInstances(mockReq(orgId), { page: 1, limit: 20 } as any);
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: orgId, page: 1, limit: 20 }),
    );
    expect(result.total).toBe(0);
  });

  it('should get instance by id', async () => {
    const expected = { id: 'inst-001', name: 'ch-prod' };
    queryBus.execute.mockResolvedValue(expected);

    const result = await controller.getInstance(mockReq(orgId), 'inst-001');
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'inst-001', organizationId: orgId }),
    );
    expect(result.name).toBe('ch-prod');
  });

  it('should update an instance', async () => {
    const dto = { name: 'ch-prod-updated' };
    commandBus.execute.mockResolvedValue({ id: 'inst-001' });

    await controller.updateInstance(mockReq(orgId), 'inst-001', dto as any);
    expect(commandBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'inst-001', name: 'ch-prod-updated', organizationId: orgId }),
    );
  });

  it('should delete an instance', async () => {
    commandBus.execute.mockResolvedValue(undefined);

    await controller.deleteInstance(mockReq(orgId), 'inst-001');
    expect(commandBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'inst-001', organizationId: orgId }),
    );
  });

  it('should query metrics with step param', async () => {
    const expected = { instanceId: 'inst-001', series: [] };
    queryBus.execute.mockResolvedValue(expected);

    const result = await controller.getMetrics(mockReq(orgId), 'inst-001', 'db.clickhouse.queries', '2025-01-01', '2025-01-02', '60');
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ instanceId: 'inst-001', step: 60 }),
    );
  });

  it('should query queries/analytics', async () => {
    queryBus.execute.mockResolvedValue({ data: [], total: 0 });

    const result = await controller.getQueries(mockReq(orgId), 'inst-001', undefined, undefined, undefined, undefined);
    expect(queryBus.execute).toHaveBeenCalled();
  });

  it('should query tables health', async () => {
    queryBus.execute.mockResolvedValue([]);

    const result = await controller.getTables(mockReq(orgId), 'inst-001', undefined);
    expect(queryBus.execute).toHaveBeenCalled();
  });

  it('should query replication', async () => {
    queryBus.execute.mockResolvedValue([]);

    await controller.getReplication(mockReq(orgId), 'inst-001');
    expect(queryBus.execute).toHaveBeenCalled();
  });

  it('should query cluster topology', async () => {
    queryBus.execute.mockResolvedValue([]);

    await controller.getCluster(mockReq(orgId), 'inst-001');
    expect(queryBus.execute).toHaveBeenCalled();
  });

  it('should query storage', async () => {
    queryBus.execute.mockResolvedValue({ disks: [], totalBytes: 0, freeBytes: 0, usedBytes: 0, usagePercent: 0 });

    await controller.getStorage(mockReq(orgId), 'inst-001');
    expect(queryBus.execute).toHaveBeenCalled();
  });

  it('should query dictionaries', async () => {
    queryBus.execute.mockResolvedValue([]);

    await controller.getDictionaries(mockReq(orgId), 'inst-001');
    expect(queryBus.execute).toHaveBeenCalled();
  });

  it('should use fallback org when user has no organizationId', async () => {
    queryBus.execute.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20, totalPages: 0 });

    await controller.listInstances({ user: {} } as any, { page: 1, limit: 20 } as any);
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: '' }),
    );
  });

  it('should get metrics with 1h step', async () => {
    queryBus.execute.mockResolvedValue({ instanceId: 'inst-001', series: [] });
    await controller.getMetrics(mockReq(orgId), 'inst-001', undefined, undefined, undefined, '1h');
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ step: 3600 }),
    );
  });

  it('should get metrics with 1d step', async () => {
    queryBus.execute.mockResolvedValue({ instanceId: 'inst-001', series: [] });
    await controller.getMetrics(mockReq(orgId), 'inst-001', undefined, undefined, undefined, '1d');
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ step: 86400 }),
    );
  });

  it('should get metrics with default step when unrecognized', async () => {
    queryBus.execute.mockResolvedValue({ instanceId: 'inst-001', series: [] });
    await controller.getMetrics(mockReq(orgId), 'inst-001', undefined, undefined, undefined, undefined);
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ step: 60 }),
    );
  });

  it('should get metrics with explicit from/to', async () => {
    queryBus.execute.mockResolvedValue({ instanceId: 'inst-001', series: [] });
    await controller.getMetrics(mockReq(orgId), 'inst-001', 'metric1,metric2', '2025-01-01', '2025-01-02', '60');
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        metricNames: ['metric1', 'metric2'],
        from: expect.any(Date),
        to: expect.any(Date),
      }),
    );
  });

  it('should get query fingerprint', async () => {
    queryBus.execute.mockResolvedValue({ data: [], total: 0 });
    await controller.getQueryFingerprint(mockReq(orgId), 'inst-001', 'fp%20123', '2025-01-01', '2025-01-02', '50');
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        fingerprint: 'fp 123',
        limit: 50,
      }),
    );
  });

  it('should get query fingerprint with defaults', async () => {
    queryBus.execute.mockResolvedValue({ data: [], total: 0 });
    await controller.getQueryFingerprint(mockReq(orgId), 'inst-001', 'fp1', undefined, undefined, undefined);
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        fingerprint: 'fp1',
        limit: 100,
      }),
    );
  });

  it('should get table parts', async () => {
    queryBus.execute.mockResolvedValue([]);
    await controller.getTableParts(mockReq(orgId), 'inst-001', 'mydb', 'mytable');
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ database: 'mydb', table: 'mytable' }),
    );
  });

  it('should get queries with explicit params', async () => {
    queryBus.execute.mockResolvedValue({ data: [], total: 0 });
    await controller.getQueries(mockReq(orgId), 'inst-001', '2025-01-01', '2025-01-02', 'SELECT', '100');
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({
        queryKind: 'SELECT',
        limit: 100,
      }),
    );
  });

  it('should create instance with metadata', async () => {
    const dto = { name: 'ch-meta', host: 'ch.internal', httpPort: 8123, nativePort: 9000, metadata: { env: 'prod' } };
    commandBus.execute.mockResolvedValue({ id: 'inst-002' });
    await controller.createInstance(mockReq(orgId), dto as any);
    expect(commandBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ metadata: { env: 'prod' } }),
    );
  });
});

// ─── Step auto-selection logic ──────────────────────────────────────────────────

describe('QueryClickHouseMetricsHandler - Step auto-selection', () => {
  let handler: QueryClickHouseMetricsHandler;
  let mockRepo: { queryMetrics: jest.Mock };

  beforeEach(() => {
    mockRepo = { queryMetrics: jest.fn().mockResolvedValue([]) };
    handler = new QueryClickHouseMetricsHandler(mockRepo as any);
  });

  async function runStep(step: number): Promise<string> {
    const result = await handler.execute(
      new QueryClickHouseMetricsQuery('inst-1', 'a0000000-0000-0000-0000-000000000001', ['metric'], new Date(), new Date(), step),
    );
    return result.table;
  }

  it('step < 300 should use raw table', async () => {
    expect(await runStep(60)).toBe('db_clickhouse_metrics');
    expect(await runStep(120)).toBe('db_clickhouse_metrics');
    expect(await runStep(299)).toBe('db_clickhouse_metrics');
  });

  it('300 <= step < 3600 should use 1m rollup', async () => {
    expect(await runStep(300)).toBe('db_clickhouse_metrics_1m');
    expect(await runStep(600)).toBe('db_clickhouse_metrics_1m');
    expect(await runStep(3599)).toBe('db_clickhouse_metrics_1m');
  });

  it('3600 <= step < 86400 should use 1h rollup', async () => {
    expect(await runStep(3600)).toBe('db_clickhouse_metrics_1h');
    expect(await runStep(7200)).toBe('db_clickhouse_metrics_1h');
    expect(await runStep(86399)).toBe('db_clickhouse_metrics_1h');
  });

  it('step >= 86400 should use 1d rollup', async () => {
    expect(await runStep(86400)).toBe('db_clickhouse_metrics_1d');
    expect(await runStep(604800)).toBe('db_clickhouse_metrics_1d');
  });

  it('should pass correct table to repository', async () => {
    await runStep(3600);
    expect(mockRepo.queryMetrics).toHaveBeenCalledWith(
      expect.objectContaining({ table: 'db_clickhouse_metrics_1h' }),
    );
  });

  it('should return ISO date strings in response', async () => {
    const from = new Date('2025-01-01T00:00:00Z');
    const to = new Date('2025-01-02T00:00:00Z');
    const result = await handler.execute(
      new QueryClickHouseMetricsQuery('inst-1', 'a0000000-0000-0000-0000-000000000001', ['m'], from, to, 3600),
    );
    expect(result.from).toBe(from.toISOString());
    expect(result.to).toBe(to.toISOString());
    expect(result.step).toBe(3600);
  });
});

// ─── Command/Query DTO validation ───────────────────────────────────────────────

describe('ClickHouse DTOs', () => {
  it('CreateClickHouseInstanceCommand should carry all fields', () => {
    const cmd = new CreateClickHouseInstanceCommand(
      'a0000000-0000-0000-0000-000000000001', 'ch-prod', 'ch.internal', 8123, 9000, 'cluster-1', 'ws-1', 'tenant-1', { key: 'value' },
    );
    expect(cmd.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
    expect(cmd.name).toBe('ch-prod');
    expect(cmd.host).toBe('ch.internal');
    expect(cmd.httpPort).toBe(8123);
    expect(cmd.nativePort).toBe(9000);
    expect(cmd.clusterName).toBe('cluster-1');
    expect(cmd.workspaceId).toBe('ws-1');
    expect(cmd.tenantId).toBe('tenant-1');
    expect(cmd.metadata).toEqual({ key: 'value' });
  });

  it('CreateClickHouseInstanceCommand should have default ports', () => {
    const cmd = new CreateClickHouseInstanceCommand('a0000000-0000-0000-0000-000000000001', 'ch-test', 'localhost');
    expect(cmd.httpPort).toBe(8123);
    expect(cmd.nativePort).toBe(9000);
    expect(cmd.clusterName).toBeUndefined();
  });

  it('QueryClickHouseInstancesQuery should carry filter params', () => {
    const query = new QueryClickHouseInstancesQuery(
      'a0000000-0000-0000-0000-000000000001', 1, 20, 'healthy', 'cluster-1', 'name', 'ASC',
    );
    expect(query.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
    expect(query.page).toBe(1);
    expect(query.limit).toBe(20);
    expect(query.status).toBe('healthy');
    expect(query.clusterName).toBe('cluster-1');
    expect(query.sortBy).toBe('name');
    expect(query.sortOrder).toBe('ASC');
  });

  it('QueryClickHouseMetricsQuery should have default step', () => {
    const query = new QueryClickHouseMetricsQuery('inst-1', 'a0000000-0000-0000-0000-000000000001', ['m'], new Date(), new Date());
    expect(query.step).toBe(60);
  });
});

// ─── Tenant isolation verification ──────────────────────────────────────────────

describe('Tenant isolation', () => {
  let controller: ClickhouseMonitoringController;
  let commandBus: jest.Mocked<CommandBus>;
  let queryBus: jest.Mocked<QueryBus>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ClickhouseMonitoringController],
      providers: [
        { provide: CommandBus, useValue: { execute: jest.fn() } },
        { provide: QueryBus, useValue: { execute: jest.fn() } },
      ],
    }).compile();
    controller = module.get(ClickhouseMonitoringController);
    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);
  });

  it('should scope instance list to requesting org', async () => {
    queryBus.execute.mockResolvedValue({ data: [], total: 0, page: 1, limit: 20, totalPages: 0 });

    await controller.listInstances(mockReq('org-A'), { page: 1, limit: 20 } as any);
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-A' }),
    );
  });

  it('should scope get-by-id to requesting org', async () => {
    queryBus.execute.mockResolvedValue({ id: 'inst-1' });

    await controller.getInstance(mockReq('org-B'), 'inst-1');
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'inst-1', organizationId: 'org-B' }),
    );
  });

  it('should scope create to requesting org', async () => {
    commandBus.execute.mockResolvedValue({ id: 'new' });

    await controller.createInstance(mockReq('org-C'), { name: 'test', host: 'h' } as any);
    expect(commandBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: 'org-C' }),
    );
  });

  it('should scope delete to requesting org', async () => {
    commandBus.execute.mockResolvedValue(undefined);

    await controller.deleteInstance(mockReq('org-D'), 'inst-1');
    expect(commandBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'inst-1', organizationId: 'org-D' }),
    );
  });

  it('should scope metrics query to requesting org', async () => {
    queryBus.execute.mockResolvedValue({ instanceId: 'inst-1', series: [] });

    await controller.getMetrics(mockReq('org-E'), 'inst-1', 'm', '2025-01-01', '2025-01-02', '60');
    expect(queryBus.execute).toHaveBeenCalledWith(
      expect.objectContaining({ instanceId: 'inst-1', organizationId: 'org-E' }),
    );
  });
});

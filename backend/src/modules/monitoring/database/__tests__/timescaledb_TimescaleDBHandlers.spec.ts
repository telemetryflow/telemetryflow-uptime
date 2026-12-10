import { RegisterTsdbInstanceHandler } from '../db-timescaledb/application/handlers/RegisterTsdbInstance.handler';
import { UpdateTsdbInstanceHandler } from '../db-timescaledb/application/handlers/UpdateTsdbInstance.handler';
import { DeregisterTsdbInstanceHandler } from '../db-timescaledb/application/handlers/DeregisterTsdbInstance.handler';
import { ListTsdbInstancesHandler } from '../db-timescaledb/application/handlers/ListTsdbInstances.handler';
import { GetTsdbInstanceHandler } from '../db-timescaledb/application/handlers/GetTsdbInstance.handler';
import { GetTsdbStatsHandler } from '../db-timescaledb/application/handlers/GetTsdbStats.handler';
import { ListHypertablesHandler } from '../db-timescaledb/application/handlers/ListHypertables.handler';
import { GetHypertableChunksHandler } from '../db-timescaledb/application/handlers/GetHypertableChunks.handler';
import { GetCompressionStatsHandler } from '../db-timescaledb/application/handlers/GetCompressionStats.handler';
import { GetRetentionPoliciesHandler } from '../db-timescaledb/application/handlers/GetRetentionPolicies.handler';
import { ListContinuousAggregatesHandler } from '../db-timescaledb/application/handlers/ListContinuousAggregates.handler';
import { ListJobsHandler } from '../db-timescaledb/application/handlers/ListJobs.handler';
import { GetTsdbInstanceMetricsHandler } from '../db-timescaledb/application/handlers/GetTsdbInstanceMetrics.handler';
import { GetJobHistoryHandler } from '../db-timescaledb/application/handlers/GetJobHistory.handler';
import { GetDataNodesHandler } from '../db-timescaledb/application/handlers/GetDataNodes.handler';
import { SyncTsdbMetricsHandler } from '../db-timescaledb/application/handlers/SyncTsdbMetrics.handler';
import { RegisterTsdbInstanceCommand } from '../db-timescaledb/application/commands/RegisterTsdbInstance.command';
import { UpdateTsdbInstanceCommand } from '../db-timescaledb/application/commands/UpdateTsdbInstance.command';
import { DeregisterTsdbInstanceCommand } from '../db-timescaledb/application/commands/DeregisterTsdbInstance.command';
import { SyncTsdbMetricsCommand } from '../db-timescaledb/application/commands/SyncTsdbMetrics.command';
import { ListTsdbInstancesQuery } from '../db-timescaledb/application/queries/ListTsdbInstances.query';
import { GetTsdbInstanceQuery } from '../db-timescaledb/application/queries/GetTsdbInstance.query';
import { GetTsdbStatsQuery } from '../db-timescaledb/application/queries/GetTsdbStats.query';
import { ListHypertablesQuery } from '../db-timescaledb/application/queries/ListHypertables.query';
import { GetHypertableChunksQuery } from '../db-timescaledb/application/queries/GetHypertableChunks.query';
import { GetCompressionStatsQuery } from '../db-timescaledb/application/queries/GetCompressionStats.query';
import { GetRetentionPoliciesQuery } from '../db-timescaledb/application/queries/GetRetentionPolicies.query';
import { ListContinuousAggregatesQuery } from '../db-timescaledb/application/queries/ListContinuousAggregates.query';
import { ListJobsQuery } from '../db-timescaledb/application/queries/ListJobs.query';
import { GetTsdbInstanceMetricsQuery } from '../db-timescaledb/application/queries/GetTsdbInstanceMetrics.query';
import { GetJobHistoryQuery } from '../db-timescaledb/application/queries/GetJobHistory.query';
import { GetDataNodesQuery } from '../db-timescaledb/application/queries/GetDataNodes.query';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

function createInstanceRepo() {
  return {
    save: jest.fn(),
    update: jest.fn(),
    softDelete: jest.fn(),
    findById: jest.fn(),
    findAll: jest.fn(),
    updateLastSeen: jest.fn(),
  };
}

function createMetricsRepo() {
  return {
    queryMetrics: jest.fn(),
    queryHypertables: jest.fn(),
    queryChunks: jest.fn(),
    queryCompressionStats: jest.fn(),
    queryRetentionPolicies: jest.fn(),
    queryContinuousAggregates: jest.fn(),
    queryJobs: jest.fn(),
    queryJobHistory: jest.fn(),
    queryDataNodes: jest.fn(),
    insertMetrics: jest.fn(),
  };
}

describe('RegisterTsdbInstanceHandler', () => {
  let handler: RegisterTsdbInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new RegisterTsdbInstanceHandler(instanceRepo as any);
  });

  it('should save a new instance with provided fields', async () => {
    const saved = { id: 'tsdb-001', name: 'tsdb-prod' };
    instanceRepo.save.mockResolvedValue(saved);

    const cmd = new RegisterTsdbInstanceCommand(
      ORG_ID, 'tsdb-prod', '10.0.0.3', 5432, 'telemetry', '15.4', '2.14', true, { env: 'prod' }, 'ws-1', 'ten-1',
    );

    const result = await handler.execute(cmd);

    expect(instanceRepo.save).toHaveBeenCalledWith({
      name: 'tsdb-prod',
      host: '10.0.0.3',
      port: 5432,
      databaseName: 'telemetry',
      pgVersion: '15.4',
      tsdbVersion: '2.14',
      isDistributed: true,
      tags: { env: 'prod' },
      organizationId: ORG_ID,
      workspaceId: 'ws-1',
      tenantId: 'ten-1',
      status: 'unknown',
    });
    expect(result).toEqual(saved);
  });

  it('should use default tags when not provided', async () => {
    instanceRepo.save.mockResolvedValue({ id: 'tsdb-002' });

    const cmd = new RegisterTsdbInstanceCommand(
      ORG_ID, 'tsdb', '10.0.0.3', 5432, 'metrics',
    );

    await handler.execute(cmd);

    expect(instanceRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({ tags: {} }),
    );
  });
});

describe('UpdateTsdbInstanceHandler', () => {
  let handler: UpdateTsdbInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    instanceRepo.findById.mockResolvedValue({ id: 'tsdb-001' });
    handler = new UpdateTsdbInstanceHandler(instanceRepo as any);
  });

  it('should update only provided fields', async () => {
    instanceRepo.update.mockResolvedValue({ id: 'tsdb-001' });

    const cmd = new UpdateTsdbInstanceCommand(
      'tsdb-001', ORG_ID, 'new-name', '10.0.0.4', undefined, 'newdb',
    );

    const result = await handler.execute(cmd);

    expect(instanceRepo.update).toHaveBeenCalledWith('tsdb-001', {
      name: 'new-name',
      host: '10.0.0.4',
      databaseName: 'newdb',
    });
    expect(result).toEqual({ id: 'tsdb-001' });
  });

  it('should update all fields when all provided', async () => {
    instanceRepo.update.mockResolvedValue({ id: 'tsdb-001' });

    const cmd = new UpdateTsdbInstanceCommand(
      'tsdb-001', ORG_ID, 'n', 'h', 5433, 'db', '16', '2.15', false, { k: 'v' },
    );

    await handler.execute(cmd);

    expect(instanceRepo.update).toHaveBeenCalledWith('tsdb-001', {
      name: 'n',
      host: 'h',
      port: 5433,
      databaseName: 'db',
      pgVersion: '16',
      tsdbVersion: '2.15',
      isDistributed: false,
      tags: { k: 'v' },
    });
  });

  it('should call update with empty object when no fields provided', async () => {
    instanceRepo.update.mockResolvedValue({ id: 'tsdb-001' });

    const cmd = new UpdateTsdbInstanceCommand('tsdb-001', ORG_ID);

    await handler.execute(cmd);

    expect(instanceRepo.update).toHaveBeenCalledWith('tsdb-001', {});
  });
});

describe('DeregisterTsdbInstanceHandler', () => {
  let handler: DeregisterTsdbInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new DeregisterTsdbInstanceHandler(instanceRepo as any);
  });

  it('should soft-delete instance', async () => {
    instanceRepo.softDelete.mockResolvedValue(undefined);

    const cmd = new DeregisterTsdbInstanceCommand('tsdb-001', ORG_ID);
    await handler.execute(cmd);

    expect(instanceRepo.softDelete).toHaveBeenCalledWith('tsdb-001', ORG_ID);
  });
});

describe('ListTsdbInstancesHandler', () => {
  let handler: ListTsdbInstancesHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new ListTsdbInstancesHandler(instanceRepo as any);
  });

  it('should return paginated instances', async () => {
    const instances = [{ id: 'tsdb-001', name: 'prod' }, { id: 'tsdb-002', name: 'staging' }];
    instanceRepo.findAll.mockResolvedValue({ instances, total: 2 });

    const query = new ListTsdbInstancesQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result.instances).toEqual(instances);
    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
  });

  it('should pass pagination and filter options', async () => {
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 0 });

    const query = new ListTsdbInstancesQuery(ORG_ID, 2, 5, 'healthy', 'prod', 'name', 'ASC');
    await handler.execute(query);

    expect(instanceRepo.findAll).toHaveBeenCalledWith(ORG_ID, {
      page: 2,
      pageSize: 5,
      status: 'healthy',
      search: 'prod',
      sortBy: 'name',
      sortOrder: 'ASC',
    });
  });

  it('should return defaults for page and limit when not provided', async () => {
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 0 });

    const query = new ListTsdbInstancesQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
  });
});

describe('GetTsdbInstanceHandler', () => {
  let handler: GetTsdbInstanceHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new GetTsdbInstanceHandler(instanceRepo as any);
  });

  it('should return instance by id', async () => {
    const instance = { id: 'tsdb-001', name: 'prod' };
    instanceRepo.findById.mockResolvedValue(instance);

    const query = new GetTsdbInstanceQuery('tsdb-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual(instance);
    expect(instanceRepo.findById).toHaveBeenCalledWith('tsdb-001', ORG_ID);
  });

  it('should return null when not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);

    const query = new GetTsdbInstanceQuery('tsdb-999', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toBeNull();
  });
});

describe('GetTsdbStatsHandler', () => {
  let handler: GetTsdbStatsHandler;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    instanceRepo = createInstanceRepo();
    handler = new GetTsdbStatsHandler(instanceRepo as any);
  });

  it('should return stats by status', async () => {
    const instances = [
      { status: 'healthy' },
      { status: 'healthy' },
      { status: 'warning' },
      { status: 'critical' },
      { status: 'offline' },
    ];
    instanceRepo.findAll.mockResolvedValue({ instances, total: 5 });

    const query = new GetTsdbStatsQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual({
      totalInstances: 5,
      healthyInstances: 2,
      warningInstances: 1,
      criticalInstances: 1,
      offlineInstances: 1,
    });
  });

  it('should return zero stats for empty org', async () => {
    instanceRepo.findAll.mockResolvedValue({ instances: [], total: 0 });

    const query = new GetTsdbStatsQuery(ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual({
      totalInstances: 0,
      healthyInstances: 0,
      warningInstances: 0,
      criticalInstances: 0,
      offlineInstances: 0,
    });
  });
});

describe('ListHypertablesHandler', () => {
  let handler: ListHypertablesHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new ListHypertablesHandler(metricsRepo as any);
  });

  it('should return hypertables', async () => {
    const hypertables = [{ hypertable_name: 'metrics', num_chunks: 100 }];
    metricsRepo.queryHypertables.mockResolvedValue(hypertables);

    const query = new ListHypertablesQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual({ hypertables });
    expect(metricsRepo.queryHypertables).toHaveBeenCalledWith('inst-001', ORG_ID);
  });
});

describe('GetHypertableChunksHandler', () => {
  let handler: GetHypertableChunksHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new GetHypertableChunksHandler(metricsRepo as any);
  });

  it('should return chunks for hypertable', async () => {
    const chunks = [{ chunk_name: 'chunk_1', range_start: '2026-01-01' }];
    metricsRepo.queryChunks.mockResolvedValue(chunks);

    const query = new GetHypertableChunksQuery('inst-001', ORG_ID, 'metrics');
    const result = await handler.execute(query);

    expect(result).toEqual({ chunks });
    expect(metricsRepo.queryChunks).toHaveBeenCalledWith('inst-001', ORG_ID, 'metrics');
  });

  it('should pass undefined hypertableName when not provided', async () => {
    metricsRepo.queryChunks.mockResolvedValue([]);

    const query = new GetHypertableChunksQuery('inst-001', ORG_ID);
    await handler.execute(query);

    expect(metricsRepo.queryChunks).toHaveBeenCalledWith('inst-001', ORG_ID, undefined);
  });
});

describe('GetCompressionStatsHandler', () => {
  let handler: GetCompressionStatsHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new GetCompressionStatsHandler(metricsRepo as any);
  });

  it('should return compression stats', async () => {
    const stats = [{ hypertable: 'metrics', compressed_bytes: 1024 }];
    metricsRepo.queryCompressionStats.mockResolvedValue(stats);

    const query = new GetCompressionStatsQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual({ compressionStats: stats });
  });
});

describe('GetRetentionPoliciesHandler', () => {
  let handler: GetRetentionPoliciesHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new GetRetentionPoliciesHandler(metricsRepo as any);
  });

  it('should return retention policies', async () => {
    const policies = [{ hypertable: 'metrics', drop_after: '30 days' }];
    metricsRepo.queryRetentionPolicies.mockResolvedValue(policies);

    const query = new GetRetentionPoliciesQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual({ retentionPolicies: policies });
  });
});

describe('ListContinuousAggregatesHandler', () => {
  let handler: ListContinuousAggregatesHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new ListContinuousAggregatesHandler(metricsRepo as any);
  });

  it('should return continuous aggregates', async () => {
    const caggs = [{ view_name: 'metrics_hourly', materialized_only: true }];
    metricsRepo.queryContinuousAggregates.mockResolvedValue(caggs);

    const query = new ListContinuousAggregatesQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual({ continuousAggregates: caggs });
  });
});

describe('ListJobsHandler', () => {
  let handler: ListJobsHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new ListJobsHandler(metricsRepo as any);
  });

  it('should return jobs', async () => {
    const jobs = [{ job_id: 1, application_name: 'policy_refresh' }];
    metricsRepo.queryJobs.mockResolvedValue(jobs);

    const query = new ListJobsQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual({ jobs });
  });
});

describe('GetTsdbInstanceMetricsHandler', () => {
  let handler: GetTsdbInstanceMetricsHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new GetTsdbInstanceMetricsHandler(metricsRepo as any);
  });

  it('should group metrics by name into series', async () => {
    const dataPoints = [
      { metricName: 'cpu', timestamp: '2026-01-01T00:00:00Z', avgValue: 10, minValue: 5, maxValue: 20 },
      { metricName: 'cpu', timestamp: '2026-01-01T00:01:00Z', avgValue: 15, minValue: 8, maxValue: 25 },
      { metricName: 'mem', timestamp: '2026-01-01T00:00:00Z', avgValue: 50, minValue: 40, maxValue: 60 },
    ];
    metricsRepo.queryMetrics.mockResolvedValue(dataPoints);

    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-01T01:00:00Z');
    const query = new GetTsdbInstanceMetricsQuery('inst-001', ORG_ID, ['cpu', 'mem'], from, to, 60);

    const result = await handler.execute(query);

    expect(result.instance_id).toBe('inst-001');
    expect(result.from).toBe(from.toISOString());
    expect(result.to).toBe(to.toISOString());
    expect(result.step).toBe('60s');
    expect(result.series).toHaveLength(2);
    const cpuSeries = result.series.find((s: any) => s.metric_name === 'cpu');
    expect(cpuSeries.data).toHaveLength(2);
    const memSeries = result.series.find((s: any) => s.metric_name === 'mem');
    expect(memSeries.data).toHaveLength(1);
  });

  it('should return empty series for no data points', async () => {
    metricsRepo.queryMetrics.mockResolvedValue([]);

    const from = new Date();
    const to = new Date();
    const query = new GetTsdbInstanceMetricsQuery('inst-001', ORG_ID, ['cpu'], from, to, 60);

    const result = await handler.execute(query);

    expect(result.series).toEqual([]);
  });
});

describe('GetJobHistoryHandler', () => {
  let handler: GetJobHistoryHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new GetJobHistoryHandler(metricsRepo as any);
  });

  it('should return job history', async () => {
    const history = [{ job_id: 1, last_run: '2026-01-01' }];
    metricsRepo.queryJobHistory.mockResolvedValue(history);

    const query = new GetJobHistoryQuery('inst-001', ORG_ID, 'refresh', 10);
    const result = await handler.execute(query);

    expect(result).toEqual({ history });
    expect(metricsRepo.queryJobHistory).toHaveBeenCalledWith('inst-001', ORG_ID, 'refresh', 10);
  });

  it('should pass undefined optional params', async () => {
    metricsRepo.queryJobHistory.mockResolvedValue([]);

    const query = new GetJobHistoryQuery('inst-001', ORG_ID);
    await handler.execute(query);

    expect(metricsRepo.queryJobHistory).toHaveBeenCalledWith('inst-001', ORG_ID, undefined, undefined);
  });
});

describe('GetDataNodesHandler', () => {
  let handler: GetDataNodesHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    handler = new GetDataNodesHandler(metricsRepo as any);
  });

  it('should return data nodes', async () => {
    const dataNodes = [{ node_name: 'dn1', owner: 'tsdb' }];
    metricsRepo.queryDataNodes.mockResolvedValue(dataNodes);

    const query = new GetDataNodesQuery('inst-001', ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual({ dataNodes });
  });
});

describe('SyncTsdbMetricsHandler', () => {
  let handler: SyncTsdbMetricsHandler;
  let metricsRepo: ReturnType<typeof createMetricsRepo>;
  let instanceRepo: ReturnType<typeof createInstanceRepo>;

  beforeEach(() => {
    metricsRepo = createMetricsRepo();
    instanceRepo = createInstanceRepo();
    instanceRepo.findById.mockResolvedValue({ id: 'inst-001' });
    handler = new SyncTsdbMetricsHandler(metricsRepo as any, instanceRepo as any);
  });

  it('should insert metrics and update last seen', async () => {
    metricsRepo.insertMetrics.mockResolvedValue(undefined);
    instanceRepo.updateLastSeen.mockResolvedValue(undefined);

    const cmd = new SyncTsdbMetricsCommand('inst-001', ORG_ID, [
      { metricName: 'cpu', metricValue: 50, metricType: 'gauge', timestamp: '2026-01-01T00:00:00Z' },
      { metricName: 'mem', metricValue: 80, metricType: 'gauge', timestamp: '2026-01-01T00:00:00Z' },
    ]);

    await handler.execute(cmd);

    expect(metricsRepo.insertMetrics).toHaveBeenCalledWith([
      expect.objectContaining({
        metric_name: 'cpu',
        metric_value: 50,
        metric_type: 'gauge',
        organization_id: ORG_ID,
        instance_id: 'inst-001',
      }),
      expect.objectContaining({
        metric_name: 'mem',
        metric_value: 80,
        metric_type: 'gauge',
      }),
    ]);
    expect(instanceRepo.updateLastSeen).toHaveBeenCalledWith('inst-001');
  });

  it('should handle empty metrics array', async () => {
    metricsRepo.insertMetrics.mockResolvedValue(undefined);
    instanceRepo.updateLastSeen.mockResolvedValue(undefined);

    const cmd = new SyncTsdbMetricsCommand('inst-001', ORG_ID, []);

    await handler.execute(cmd);

    expect(metricsRepo.insertMetrics).toHaveBeenCalledWith([]);
    expect(instanceRepo.updateLastSeen).toHaveBeenCalledWith('inst-001');
  });
});

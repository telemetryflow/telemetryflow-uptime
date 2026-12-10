import { Test, TestingModule } from '@nestjs/testing';
import { HttpCode, HttpStatus } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import { ApiKeyGuard } from '@/modules/api-keys/guards/ApiKey.guard';
import { PostgreSQLAgentController } from '../db-postgresql/presentation/controllers/PostgreSQLAgent.controller';
import { SyncMetricsCommand } from '../db-postgresql/application/commands/SyncMetrics.command';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const INSTANCE_ID = 'b0000000-0000-0000-0000-000000000001';

const makeRequest = (overrides: Record<string, any> = {}) => ({
  apiKey: {
    organizationId: ORG_ID,
    workspaceId: 'ws-001',
    tenantId: 'ten-001',
  },
  ...overrides,
});

const validMetrics = [
  {
    metricName: 'db.postgresql.connections.active',
    value: 10,
    instanceHost: 'pg-host',
    dbname: 'mydb',
    labels: { state: 'active' },
    timestamp: '2026-01-01T00:00:00Z',
  },
];

const validQueries = [
  {
    queryid: 12345,
    fingerprint: 'SELECT * FROM users WHERE id = ?',
    queryText: 'SELECT * FROM users WHERE id = $1',
    dbname: 'mydb',
    usename: 'app_user',
    calls: 100,
    totalExecTimeMs: 500,
    minExecTimeMs: 3,
    maxExecTimeMs: 20,
    meanExecTimeMs: 5,
    stddevExecTimeMs: 2,
    rows: 500,
    sharedBlksHit: 800,
    sharedBlksRead: 50,
  },
];

const validTableStats = [
  {
    dbname: 'mydb',
    schemaname: 'public',
    tablename: 'users',
    seqScan: 1000,
    seqTupRead: 50000,
    idxScan: 2000,
    idxTupFetch: 40000,
    nTupIns: 100,
    nTupUpd: 50,
    nTupDel: 10,
    nTupHotUpd: 30,
    nLiveTup: 5000,
    nDeadTup: 100,
    tableSizeBytes: 1048576,
    totalSizeBytes: 2097152,
    bloatPct: 5,
    bloatBytes: 52428,
    lastVacuum: '2026-01-01T00:00:00Z',
    lastAutovacuum: null,
    lastAnalyze: '2026-01-01T00:00:00Z',
    lastAutoanalyze: null,
  },
];

describe('PostgreSQLAgentController', () => {
  let controller: PostgreSQLAgentController;
  let commandBus: CommandBus;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PostgreSQLAgentController],
      providers: [
        {
          provide: CommandBus,
          useValue: { execute: jest.fn().mockResolvedValue(undefined) },
        },
      ],
    })
      .overrideGuard(ApiKeyGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PostgreSQLAgentController>(PostgreSQLAgentController);
    commandBus = module.get<CommandBus>(CommandBus);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should dispatch SyncMetricsCommand with metrics only', async () => {
    const dto = { metrics: validMetrics, timestamp: '2026-01-01T00:00:00Z' };
    const req = makeRequest();

    const result = await controller.agentSync(INSTANCE_ID, dto as any, req as any);

    expect(result.accepted).toBe(true);
    expect(result.metrics).toBe(1);
    expect(result.queries).toBe(0);
    expect(result.tableStats).toBe(0);

    expect(commandBus.execute).toHaveBeenCalledTimes(1);
    const cmd = (commandBus.execute as jest.Mock).mock.calls[0][0] as SyncMetricsCommand;
    expect(cmd).toBeInstanceOf(SyncMetricsCommand);
    expect(cmd.instanceId).toBe(INSTANCE_ID);
    expect(cmd.metrics).toHaveLength(1);
    expect(cmd.metrics[0].metricName).toBe('db.postgresql.connections.active');
    expect(cmd.metrics[0].organizationId).toBe(ORG_ID);
    expect(cmd.metrics[0].instanceId).toBe(INSTANCE_ID);
    expect(cmd.queries).toHaveLength(0);
    expect(cmd.tableStats).toHaveLength(0);
  });

  it('should dispatch SyncMetricsCommand with all payload types', async () => {
    const dto = {
      metrics: validMetrics,
      queries: validQueries,
      tableStats: validTableStats,
      timestamp: '2026-01-01T00:00:00Z',
    };
    const req = makeRequest();

    const result = await controller.agentSync(INSTANCE_ID, dto as any, req as any);

    expect(result.accepted).toBe(true);
    expect(result.metrics).toBe(1);
    expect(result.queries).toBe(1);
    expect(result.tableStats).toBe(1);

    const cmd = (commandBus.execute as jest.Mock).mock.calls[0][0] as SyncMetricsCommand;
    expect(cmd.metrics).toHaveLength(1);
    expect(cmd.queries).toHaveLength(1);
    expect(cmd.tableStats).toHaveLength(1);
  });

  it('should map query stat fields correctly', async () => {
    const dto = { metrics: [], queries: validQueries, timestamp: '2026-01-01T00:00:00Z' };
    const req = makeRequest();

    await controller.agentSync(INSTANCE_ID, dto as any, req as any);

    const cmd = (commandBus.execute as jest.Mock).mock.calls[0][0] as SyncMetricsCommand;
    const q = cmd.queries[0];
    expect(q.queryid).toBe(12345);
    expect(q.fingerprint).toBe('SELECT * FROM users WHERE id = ?');
    expect(q.queryText).toBe('SELECT * FROM users WHERE id = $1');
    expect(q.dbname).toBe('mydb');
    expect(q.usename).toBe('app_user');
    expect(q.calls).toBe(100);
    expect(q.totalExecTimeMs).toBe(500);
    expect(q.meanExecTimeMs).toBe(5);
    expect(q.rows).toBe(500);
    expect(q.organizationId).toBe(ORG_ID);
    expect(q.workspaceId).toBe('ws-001');
    expect(q.tenantId).toBe('ten-001');
    expect(q.instanceId).toBe(INSTANCE_ID);
  });

  it('should map table stat fields correctly including null dates', async () => {
    const dto = { metrics: [], tableStats: validTableStats, timestamp: '2026-01-01T00:00:00Z' };
    const req = makeRequest();

    await controller.agentSync(INSTANCE_ID, dto as any, req as any);

    const cmd = (commandBus.execute as jest.Mock).mock.calls[0][0] as SyncMetricsCommand;
    const t = cmd.tableStats[0];
    expect(t.schemaname).toBe('public');
    expect(t.tablename).toBe('users');
    expect(t.seqScan).toBe(1000);
    expect(t.idxScan).toBe(2000);
    expect(t.nLiveTup).toBe(5000);
    expect(t.nDeadTup).toBe(100);
    expect(t.lastVacuum).toBeInstanceOf(Date);
    expect(t.lastAutovacuum).toBeNull();
    expect(t.organizationId).toBe(ORG_ID);
    expect(t.instanceId).toBe(INSTANCE_ID);
  });

  it('should handle empty payload gracefully', async () => {
    const dto = { metrics: [], timestamp: '2026-01-01T00:00:00Z' };
    const req = makeRequest();

    const result = await controller.agentSync(INSTANCE_ID, dto as any, req as any);

    expect(result.accepted).toBe(true);
    expect(result.metrics).toBe(0);
    expect(result.queries).toBe(0);
    expect(result.tableStats).toBe(0);
  });

  it('should use current timestamp when dto.timestamp and metric.timestamp are omitted', async () => {
    const dto = { metrics: [{ metricName: 'db.postgresql.test', value: 1, instanceHost: 'h', dbname: 'db' }] };
    const req = makeRequest();

    await controller.agentSync(INSTANCE_ID, dto as any, req as any);

    const cmd = (commandBus.execute as jest.Mock).mock.calls[0][0] as SyncMetricsCommand;
    const ts = cmd.metrics[0].timestamp;
    expect(ts).toBeInstanceOf(Date);
    expect(ts.getTime()).toBeGreaterThan(Date.now() - 5000);
  });

  it('should default optional query fields to 0', async () => {
    const minimalQuery = {
      queryid: 99999,
      fingerprint: 'SELECT 1',
      queryText: 'SELECT 1',
      dbname: 'testdb',
      usename: 'testuser',
      calls: 1,
      totalExecTimeMs: 1,
      meanExecTimeMs: 1,
      rows: 1,
    };
    const dto = { metrics: [], queries: [minimalQuery] };
    const req = makeRequest();

    await controller.agentSync(INSTANCE_ID, dto as any, req as any);

    const cmd = (commandBus.execute as jest.Mock).mock.calls[0][0] as SyncMetricsCommand;
    const q = cmd.queries[0];
    expect(q.minExecTimeMs).toBe(0);
    expect(q.maxExecTimeMs).toBe(0);
    expect(q.stddevExecTimeMs).toBe(0);
    expect(q.sharedBlksHit).toBe(0);
    expect(q.sharedBlksRead).toBe(0);
    expect(q.tempBlksRead).toBe(0);
    expect(q.walRecords).toBe(0);
  });

  it('should default optional table stat fields to 0', async () => {
    const minimalTable = {
      dbname: 'testdb',
      schemaname: 'public',
      tablename: 'test',
      seqScan: 0,
      idxScan: 0,
      nTupIns: 0,
      nTupUpd: 0,
      nTupDel: 0,
      nLiveTup: 0,
      nDeadTup: 0,
    };
    const dto = { metrics: [], tableStats: [minimalTable] };
    const req = makeRequest();

    await controller.agentSync(INSTANCE_ID, dto as any, req as any);

    const cmd = (commandBus.execute as jest.Mock).mock.calls[0][0] as SyncMetricsCommand;
    const t = cmd.tableStats[0];
    expect(t.seqTupRead).toBe(0);
    expect(t.idxTupFetch).toBe(0);
    expect(t.nTupHotUpd).toBe(0);
    expect(t.tableSizeBytes).toBe(0);
    expect(t.bloatPct).toBe(0);
    expect(t.bloatBytes).toBe(0);
    expect(t.lastVacuum).toBeNull();
    expect(t.lastAutovacuum).toBeNull();
  });

  it('should handle missing apiKey fields gracefully', async () => {
    const dto = { metrics: validMetrics };
    const req = makeRequest({ apiKey: undefined });

    await controller.agentSync(INSTANCE_ID, dto as any, req as any);

    const cmd = (commandBus.execute as jest.Mock).mock.calls[0][0] as SyncMetricsCommand;
    expect(cmd.metrics[0].organizationId).toBe('');
    expect(cmd.metrics[0].workspaceId).toBe('');
    expect(cmd.metrics[0].tenantId).toBe('');
  });
});

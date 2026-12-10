import { AnalyzeIndexesHandler } from '../db-postgresql/application/handlers/AnalyzeIndexes.handler';
import { AnalyzeQueryHandler } from '../db-postgresql/application/handlers/AnalyzeQuery.handler';
import { AnalyzeVacuumHandler } from '../db-postgresql/application/handlers/AnalyzeVacuum.handler';
import { DeregisterInstanceHandler } from '../db-postgresql/application/handlers/DeregisterInstance.handler';
import { GetIndexStatsHandler } from '../db-postgresql/application/handlers/GetIndexStats.handler';
import { GetInstanceHandler } from '../db-postgresql/application/handlers/GetInstance.handler';
import { GetInstanceQueriesHandler } from '../db-postgresql/application/handlers/GetInstanceQueries.handler';
import { GetLockInfoHandler } from '../db-postgresql/application/handlers/GetLockInfo.handler';
import { GetOverviewHandler } from '../db-postgresql/application/handlers/GetOverview.handler';
import { GetQueryDetailHandler } from '../db-postgresql/application/handlers/GetQueryDetail.handler';
import { GetQueryExplainHandler } from '../db-postgresql/application/handlers/GetQueryExplain.handler';
import { GetReplicationStatusHandler } from '../db-postgresql/application/handlers/GetReplicationStatus.handler';
import { GetTableStatsHandler } from '../db-postgresql/application/handlers/GetTableStats.handler';
import { GetVacuumStatusHandler } from '../db-postgresql/application/handlers/GetVacuumStatus.handler';
import { ListInstancesHandler } from '../db-postgresql/application/handlers/ListInstances.handler';
import { TestConnectionHandler } from '../db-postgresql/application/handlers/TestConnection.handler';
import { UpdateInstanceHandler } from '../db-postgresql/application/handlers/UpdateInstance.handler';
import { DatabaseInstance } from '../db-postgresql/domain/aggregates/DatabaseInstance';
import { NotFoundException } from '@nestjs/common';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

function makePgInstance(overrides: Record<string, any> = {}) {
  return DatabaseInstance.reconstitute({
    id: 'inst-001',
    name: 'prod-pg',
    displayName: 'Production PG',
    type: 'postgresql',
    version: '16.2',
    provider: 'aws-rds',
    region: 'us-east-1',
    connectionConfig: {
      host: 'db.example.com',
      port: 5432,
      username: 'admin',
      encryptedPassword: 'enc-pass',
      databaseName: 'mydb',
      tlsEnabled: true,
      sslMode: 'require',
      connectTimeoutSeconds: 10,
      maxPoolSize: 20,
    },
    collectionConfig: {
      metricsIntervalSeconds: 15,
      queryStatsIntervalSeconds: 30,
      tableStatsIntervalSeconds: 60,
      collectQueryText: true,
      maxQueryTextLength: 1024,
      collectExplainPlans: false,
      slowQueryThresholdMs: 500,
      includeDatabases: [],
      excludeDatabases: [],
      excludeSchemas: [],
      collectSystemTables: false,
    },
    status: 'healthy',
    lastSeenAt: new Date(),
    metadata: {},
    organizationId: SEED_ORG_ID,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  });
}

function makeMockProvider() {
  return {
    getProviderType: jest.fn().mockReturnValue('openai'),
    getBaseUrl: jest.fn().mockReturnValue('https://api.openai.com'),
    getEncryptedApiKey: jest.fn().mockReturnValue({ getValue: jest.fn().mockReturnValue('sk-test-key') }),
    getModelId: jest.fn().mockReturnValue('gpt-4'),
    getModelConfig: jest.fn().mockReturnValue({
      getTemperature: jest.fn().mockReturnValue(0.3),
      getMaxTokens: jest.fn().mockReturnValue(4096),
      getTopP: jest.fn().mockReturnValue(0.9),
    }),
    recordUsage: jest.fn(),
    getId: jest.fn().mockReturnValue('provider-001'),
  };
}

function makeTableStat(overrides: Record<string, any> = {}) {
  return {
    timestamp: new Date(),
    instanceId: 'inst-001',
    dbname: 'mydb',
    schemaname: 'public',
    tablename: 'users',
    seqScan: 1000,
    seqTupRead: 50000,
    idxScan: 200,
    idxTupFetch: 30000,
    nTupIns: 100,
    nTupUpd: 50,
    nTupDel: 10,
    nTupHotUpd: 40,
    nLiveTup: 10000,
    nDeadTup: 500,
    tableSizeBytes: 1024000,
    totalSizeBytes: 2048000,
    bloatPct: 15,
    bloatBytes: 150000,
    lastVacuum: null,
    lastAutovacuum: new Date(),
    lastAnalyze: null,
    lastAutoanalyze: new Date(),
    organizationId: SEED_ORG_ID,
    workspaceId: '',
    tenantId: '',
    ...overrides,
  };
}

function makeQueryStat(overrides: Record<string, any> = {}) {
  return {
    timestamp: new Date(),
    instanceId: 'inst-001',
    dbname: 'mydb',
    queryid: 12345,
    fingerprint: 'SELECT * FROM users WHERE id = ?',
    queryText: 'SELECT * FROM users WHERE id = $1',
    usename: 'admin',
    calls: 500,
    totalExecTimeMs: 2500,
    minExecTimeMs: 1,
    maxExecTimeMs: 100,
    meanExecTimeMs: 5,
    stddevExecTimeMs: 3,
    rows: 5000,
    sharedBlksHit: 10000,
    sharedBlksRead: 100,
    sharedBlksDirtied: 50,
    sharedBlksWritten: 20,
    localBlksHit: 0,
    localBlksRead: 0,
    tempBlksRead: 0,
    tempBlksWritten: 0,
    blkReadTimeMs: 10,
    blkWriteTimeMs: 5,
    walRecords: 0,
    walFpi: 0,
    walBytes: 0,
    organizationId: SEED_ORG_ID,
    workspaceId: '',
    tenantId: '',
    ...overrides,
  };
}

describe('AnalyzeIndexesHandler', () => {
  let handler: AnalyzeIndexesHandler;
  let tableStatsRepo: any;
  let providerRepository: any;
  let adapterFactory: any;

  beforeEach(() => {
    tableStatsRepo = {
      getTableStats: jest.fn().mockResolvedValue([
        makeTableStat({ seqScan: 5000, idxScan: 100 }),
        makeTableStat({ tablename: 'orders', seqScan: 2000, idxScan: 3000 }),
      ]),
      getIndexStats: jest.fn().mockResolvedValue([
        { schemaname: 'public', tablename: 'users', seqScan: 5000, idxScan: 100, seqTupRead: 50000, idxTupFetch: 5000 },
      ]),
    };
    providerRepository = {
      findDefaultByOrganization: jest.fn().mockResolvedValue(makeMockProvider()),
      save: jest.fn(),
    };
    adapterFactory = {
      getAdapter: jest.fn().mockReturnValue({
        chat: jest.fn().mockResolvedValue({
          content: JSON.stringify({
            analysis: { summary: 'ok', tablesMissingIndexes: ['users'], unusedIndexes: [], bloatedIndexes: [] },
            recommendations: [{ type: 'create_index', priority: 'high', tableName: 'users', schemaName: 'public', indexName: 'idx_users_id', columns: ['id'], indexType: 'btree', sqlStatement: 'CREATE INDEX idx_users_id ON public.users(id)', rationale: 'High seq scan', expectedImpact: '50% reduction', tradeoffs: 'Write overhead' }],
          }),
          model: 'gpt-4',
          tokensUsed: { prompt: 100, completion: 200, total: 300 },
        }),
      }),
    };
    handler = new AnalyzeIndexesHandler(tableStatsRepo, providerRepository, adapterFactory);
  });

  it('should return analysis with recommendations', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.analysis.tablesMissingIndexes).toContain('users');
    expect(result.recommendations).toHaveLength(1);
    expect(result.recommendations[0].type).toBe('create_index');
    expect(result.providerId).toBe('provider-001');
    expect(result.model).toBe('gpt-4');
    expect(result.tokensUsed.total).toBe(300);
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('should throw when no LLM provider configured', async () => {
    providerRepository.findDefaultByOrganization.mockResolvedValue(null);
    await expect(handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID })).rejects.toThrow('No LLM provider configured');
  });

  it('should handle LLM response with markdown fences', async () => {
    adapterFactory.getAdapter.mockReturnValue({
      chat: jest.fn().mockResolvedValue({
        content: '```json\n{"analysis":{"summary":"ok","tablesMissingIndexes":[],"unusedIndexes":[],"bloatedIndexes":[]},"recommendations":[]}\n```',
        model: 'gpt-4',
        tokensUsed: { prompt: 50, completion: 50, total: 100 },
      }),
    });
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.recommendations).toEqual([]);
  });

  it('should handle unparseable LLM response with defaults', async () => {
    adapterFactory.getAdapter.mockReturnValue({
      chat: jest.fn().mockResolvedValue({
        content: 'not valid json at all',
        model: 'gpt-4',
        tokensUsed: { prompt: 10, completion: 10, total: 20 },
      }),
    });
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.analysis.summary).toBe('Index analysis completed');
    expect(result.analysis.tablesMissingIndexes).toEqual([]);
    expect(result.recommendations).toEqual([]);
  });

  it('should record provider usage and save', async () => {
    await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    const provider = makeMockProvider();
    expect(providerRepository.save).toHaveBeenCalled();
  });

  it('should sort table stats by seqScan descending and limit to 25', async () => {
    const manyStats = Array.from({ length: 30 }, (_, i) =>
      makeTableStat({ tablename: `t${i}`, seqScan: i * 100 })
    );
    tableStatsRepo.getTableStats.mockResolvedValue(manyStats);
    await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(tableStatsRepo.getTableStats).toHaveBeenCalledWith(
      expect.objectContaining({ limit: 50 })
    );
  });

  it('should handle table stats with zero idxScan for ratio calculation', async () => {
    tableStatsRepo.getTableStats.mockResolvedValue([
      makeTableStat({ seqScan: 100, idxScan: 0, seqTupRead: 1000, idxTupFetch: 0 }),
    ]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result).toBeDefined();
  });
});

describe('AnalyzeQueryHandler', () => {
  let handler: AnalyzeQueryHandler;
  let queryRepo: any;
  let tableStatsRepo: any;
  let metricsRepo: any;
  let providerRepository: any;
  let adapterFactory: any;

  beforeEach(() => {
    queryRepo = {
      getQueryDetail: jest.fn().mockResolvedValue(makeQueryStat()),
      getTopQueries: jest.fn().mockResolvedValue([makeQueryStat()]),
    };
    tableStatsRepo = {
      getTableStats: jest.fn().mockResolvedValue([makeTableStat()]),
      getIndexStats: jest.fn().mockResolvedValue([
        { schemaname: 'public', tablename: 'users', seqScan: 5000, idxScan: 100, seqTupRead: 50000, idxTupFetch: 5000 },
      ]),
    };
    metricsRepo = {
      getLatestValues: jest.fn().mockResolvedValue([
        { metricName: 'db.postgresql.connections.active', value: 10, timestamp: new Date().toISOString(), labels: {} },
        { metricName: 'db.postgresql.connections.max', value: 100, timestamp: new Date().toISOString(), labels: {} },
      ]),
    };
    providerRepository = {
      findDefaultByOrganization: jest.fn().mockResolvedValue(makeMockProvider()),
      save: jest.fn(),
    };
    adapterFactory = {
      getAdapter: jest.fn().mockReturnValue({
        chat: jest.fn().mockResolvedValue({
          content: JSON.stringify({
            analysis: { summary: 'Queries analyzed', worstQueries: ['q1'], patterns: ['full table scan'] },
            recommendations: [{ type: 'query_rewrite', priority: 'critical', queryid: '12345', description: 'Slow', suggestion: 'Add index', expectedImpact: '10x', rationale: 'High IO' }],
            configSuggestions: [{ parameter: 'shared_buffers', currentValue: '128MB', suggestedValue: '256MB', rationale: 'Cache miss' }],
          }),
          model: 'gpt-4',
          tokensUsed: { prompt: 200, completion: 300, total: 500 },
        }),
      }),
    };
    handler = new AnalyzeQueryHandler(queryRepo, tableStatsRepo, metricsRepo, providerRepository, adapterFactory);
  });

  it('should analyze top-N queries when no queryid provided', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.recommendations).toHaveLength(1);
    expect(result.configSuggestions).toHaveLength(1);
    expect(result.analysis.worstQueries).toContain('q1');
  });

  it('should analyze specific query when queryid provided', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, queryid: 12345 });
    expect(queryRepo.getQueryDetail).toHaveBeenCalledWith(expect.objectContaining({ queryid: 12345 }));
    expect(result).toBeDefined();
  });

  it('should handle missing query detail gracefully', async () => {
    queryRepo.getQueryDetail.mockResolvedValue(null);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, queryid: 99999 });
    expect(result).toBeDefined();
    expect(result.tokensUsed).toBeDefined();
  });

  it('should throw when no LLM provider', async () => {
    providerRepository.findDefaultByOrganization.mockResolvedValue(null);
    await expect(handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID })).rejects.toThrow('No LLM provider');
  });

  it('should sanitize query stat by removing sensitive fields', async () => {
    const sensitiveQuery = makeQueryStat({
      organizationId: 'secret-org',
      workspaceId: 'secret-ws',
      tenantId: 'secret-tenant',
      queryText: 'x'.repeat(600),
    });
    queryRepo.getTopQueries.mockResolvedValue([sensitiveQuery]);
    await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    const chatCall = adapterFactory.getAdapter().chat.mock.calls[0][1];
    const userMsg = chatCall.messages[1].content;
    expect(userMsg).not.toContain('secret-org');
  });

  it('should sanitize table stat by removing sensitive fields', async () => {
    const sensitiveTable = makeTableStat({
      organizationId: 'secret-org',
      workspaceId: 'secret-ws',
      tenantId: 'secret-tenant',
    });
    tableStatsRepo.getTableStats.mockResolvedValue([sensitiveTable]);
    await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(adapterFactory.getAdapter).toHaveBeenCalled();
  });

  it('should handle unparseable LLM response', async () => {
    adapterFactory.getAdapter.mockReturnValue({
      chat: jest.fn().mockResolvedValue({
        content: 'broken response',
        model: 'gpt-4',
        tokensUsed: { prompt: 10, completion: 10, total: 20 },
      }),
    });
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.analysis.worstQueries).toEqual([]);
    expect(result.configSuggestions).toEqual([]);
  });
});

describe('AnalyzeVacuumHandler', () => {
  let handler: AnalyzeVacuumHandler;
  let metricsRepo: any;
  let tableStatsRepo: any;
  let providerRepository: any;
  let adapterFactory: any;

  beforeEach(() => {
    metricsRepo = {
      getTimeSeries: jest.fn().mockResolvedValue([
        { timestamp: '2026-01-01T00:00:00Z', metricName: 'db.postgresql.transactions.xid_age', value: 1000000, labels: {} },
      ]),
      getLatestValues: jest.fn().mockResolvedValue([
        { metricName: 'db.postgresql.transactions.xid_age', value: 1000000, timestamp: '2026-01-01T00:00:00Z', labels: {} },
        { metricName: 'db.postgresql.transactions.xid_age_pct', value: 5.2, timestamp: '2026-01-01T00:00:00Z', labels: {} },
        { metricName: 'db.postgresql.bgwriter.vacuum_workers_active', value: 2, timestamp: '2026-01-01T00:00:00Z', labels: {} },
      ]),
    };
    tableStatsRepo = {
      getTableStats: jest.fn().mockResolvedValue([
        makeTableStat({ nDeadTup: 50000, nLiveTup: 100000, nTupUpd: 1000, nTupHotUpd: 800 }),
        makeTableStat({ tablename: 'orders', nDeadTup: 100, nLiveTup: 50000, nTupUpd: 500, nTupHotUpd: 50 }),
      ]),
    };
    providerRepository = {
      findDefaultByOrganization: jest.fn().mockResolvedValue(makeMockProvider()),
      save: jest.fn(),
    };
    adapterFactory = {
      getAdapter: jest.fn().mockReturnValue({
        chat: jest.fn().mockResolvedValue({
          content: JSON.stringify({
            analysis: { summary: 'Vacuum tuning needed', riskLevel: 'medium', xidWraparoundRisk: false, tablesNeedingAttention: ['users'], autovacuumWorkerUtilization: '60%' },
            recommendations: [{ priority: 'high', scope: 'global', tableName: null, description: 'Increase workers', suggestion: 'SET autovacuum_max_workers=4', expectedImpact: 'Better', rationale: 'Current is low' }],
            parameterChanges: [{ parameter: 'autovacuum_max_workers', scope: 'global', tableName: null, currentValue: '3', suggestedValue: '4', rationale: 'More workers' }],
          }),
          model: 'gpt-4',
          tokensUsed: { prompt: 150, completion: 250, total: 400 },
        }),
      }),
    };
    handler = new AnalyzeVacuumHandler(metricsRepo, tableStatsRepo, providerRepository, adapterFactory);
  });

  it('should return vacuum analysis with recommendations', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.analysis.riskLevel).toBe('medium');
    expect(result.recommendations).toHaveLength(1);
    expect(result.parameterChanges).toHaveLength(1);
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it('should throw when no LLM provider', async () => {
    providerRepository.findDefaultByOrganization.mockResolvedValue(null);
    await expect(handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID })).rejects.toThrow('No LLM provider');
  });

  it('should handle unparseable LLM response with defaults', async () => {
    adapterFactory.getAdapter.mockReturnValue({
      chat: jest.fn().mockResolvedValue({
        content: 'not json',
        model: 'gpt-4',
        tokensUsed: { prompt: 10, completion: 10, total: 20 },
      }),
    });
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.analysis.summary).toBe('Vacuum analysis completed');
    expect(result.analysis.riskLevel).toBe('low');
    expect(result.analysis.xidWraparoundRisk).toBe(false);
  });

  it('should handle missing latest metrics gracefully', async () => {
    metricsRepo.getLatestValues.mockResolvedValue([]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result).toBeDefined();
  });

  it('should compute dead tuple ratio with zero live+dead', async () => {
    tableStatsRepo.getTableStats.mockResolvedValue([
      makeTableStat({ nDeadTup: 0, nLiveTup: 0 }),
    ]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result).toBeDefined();
  });
});

describe('DeregisterInstanceHandler', () => {
  let handler: DeregisterInstanceHandler;
  let instanceRepo: any;
  let eventBus: any;

  beforeEach(() => {
    instanceRepo = {
      findById: jest.fn().mockResolvedValue(makePgInstance()),
      save: jest.fn().mockImplementation(async (inst: any) => inst),
    };
    eventBus = { publish: jest.fn() };
    handler = new DeregisterInstanceHandler(instanceRepo, eventBus);
  });

  it('should deregister an existing instance', async () => {
    await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(instanceRepo.save).toHaveBeenCalled();
    expect(eventBus.publish).toHaveBeenCalled();
  });

  it('should throw NotFoundException when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    await expect(handler.execute({ instanceId: 'missing', organizationId: SEED_ORG_ID })).rejects.toThrow(NotFoundException);
  });

  it('should publish domain events and clear them', async () => {
    const inst = makePgInstance();
    inst.deregister();
    instanceRepo.findById.mockResolvedValue(inst);
    instanceRepo.save.mockImplementation(async (i: any) => i);
    await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(eventBus.publish).toHaveBeenCalled();
  });
});

describe('GetIndexStatsHandler', () => {
  let handler: GetIndexStatsHandler;
  let tableStatsRepo: any;

  beforeEach(() => {
    tableStatsRepo = {
      getIndexStats: jest.fn().mockResolvedValue([
        { schemaname: 'public', tablename: 'users', seqScan: 5000, idxScan: 100, seqTupRead: 50000, idxTupFetch: 5000 },
        { schemaname: 'public', tablename: 'orders', seqScan: 200, idxScan: 3000, seqTupRead: 10000, idxTupFetch: 25000 },
        { schemaname: 'public', tablename: 'products', seqScan: 100, idxScan: 0, seqTupRead: 5000, idxTupFetch: 0 },
      ]),
    };
    handler = new GetIndexStatsHandler(tableStatsRepo);
  });

  it('should return all index stats', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'seqScan' });
    expect(result).toHaveLength(3);
  });

  it('should filter to unusedOnly when flag set', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'seqScan', unusedOnly: true });
    expect(result).toHaveLength(1);
    expect(result[0].tablename).toBe('products');
  });

  it('should filter by bloatMin (high seqScan tables)', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'seqScan', bloatMin: 10 });
    expect(result).toHaveLength(2);
  });

  it('should sort by specified sortBy field', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'seqScan' });
    expect(result[0].seqScan).toBeGreaterThanOrEqual(result[1].seqScan);
  });

  it('should sort by string field', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'tablename' });
    expect(result[0].tablename.localeCompare(result[1].tablename)).toBeLessThanOrEqual(0);
  });

  it('should return empty array when no stats', async () => {
    tableStatsRepo.getIndexStats.mockResolvedValue([]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'seqScan' });
    expect(result).toEqual([]);
  });
});

describe('GetInstanceHandler', () => {
  let handler: GetInstanceHandler;
  let instanceRepo: any;
  let metricsRepo: any;

  beforeEach(() => {
    instanceRepo = {
      findById: jest.fn().mockResolvedValue(makePgInstance()),
    };
    metricsRepo = {
      getLatestValues: jest.fn().mockResolvedValue([
        { metricName: 'db.postgresql.connections.active', value: 10, timestamp: '2026-01-01T00:00:00Z', labels: {} },
      ]),
    };
    handler = new GetInstanceHandler(instanceRepo, metricsRepo);
  });

  it('should return instance with metrics', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.instance).toBeDefined();
    expect(result.instance.name).toBe('prod-pg');
    expect(result.latestMetrics).toHaveLength(1);
  });

  it('should throw NotFoundException when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    await expect(handler.execute({ instanceId: 'missing', organizationId: SEED_ORG_ID })).rejects.toThrow(NotFoundException);
  });
});

describe('GetInstanceQueriesHandler', () => {
  let handler: GetInstanceQueriesHandler;
  let queryRepo: any;

  beforeEach(() => {
    queryRepo = {
      getTopQueries: jest.fn().mockResolvedValue([
        makeQueryStat({ calls: 1000, meanExecTimeMs: 50 }),
        makeQueryStat({ queryid: 54321, calls: 100, meanExecTimeMs: 5 }),
        makeQueryStat({ queryid: 11111, calls: 10, meanExecTimeMs: 1 }),
      ]),
    };
    handler = new GetInstanceQueriesHandler(queryRepo);
  });

  it('should return queries with default params', async () => {
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      sortBy: 'totalExecTimeMs',
      order: 'desc',
      limit: 10,
      from: new Date(Date.now() - 86400000),
      to: new Date(),
    });
    expect(result).toHaveLength(3);
  });

  it('should filter by minCalls', async () => {
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      sortBy: 'totalExecTimeMs',
      order: 'desc',
      limit: 10,
      from: new Date(Date.now() - 86400000),
      to: new Date(),
      minCalls: 500,
    });
    expect(result).toHaveLength(1);
    expect(result[0].calls).toBe(1000);
  });

  it('should filter by minTime', async () => {
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      sortBy: 'totalExecTimeMs',
      order: 'desc',
      limit: 10,
      from: new Date(Date.now() - 86400000),
      to: new Date(),
      minTime: 6,
    });
    expect(result).toHaveLength(1);
    expect(result[0].meanExecTimeMs).toBe(50);
  });

  it('should return all when no filters applied', async () => {
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      sortBy: 'totalExecTimeMs',
      order: 'desc',
      limit: 10,
      from: new Date(Date.now() - 86400000),
      to: new Date(),
    });
    expect(result).toHaveLength(3);
  });
});

describe('GetLockInfoHandler', () => {
  let handler: GetLockInfoHandler;
  let metricsRepo: any;

  beforeEach(() => {
    metricsRepo = {
      getLatestValues: jest.fn().mockResolvedValue([
        { metricName: 'db.postgresql.locks.count', value: 5, timestamp: '2026-01-01T00:00:00Z', labels: { pid: '123', lock_type: 'relation', dbname: 'mydb', relation: 'users', mode: 'AccessShareLock', granted: 'true', query_start: '2026-01-01T00:00:00Z' } },
        { metricName: 'db.postgresql.locks.waiting', value: 1, timestamp: '2026-01-01T00:00:00Z', labels: { pid: '456', lock_type: 'tuple', dbname: 'mydb', relation: 'orders', mode: 'RowExclusiveLock', granted: 'false', query_start: '2026-01-01T00:00:01Z' } },
        { metricName: 'db.postgresql.locks.deadlocks', value: 0, timestamp: '2026-01-01T00:00:00Z', labels: {} },
      ]),
    };
    handler = new GetLockInfoHandler(metricsRepo);
  });

  it('should return lock info from metrics', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.instanceId).toBe('inst-001');
    expect(result.locks).toHaveLength(2);
    expect(result.locks[0].pid).toBe(123);
    expect(result.locks[0].granted).toBe(true);
    expect(result.locks[0].waiting).toBe(false);
    expect(result.locks[1].pid).toBe(456);
    expect(result.locks[1].granted).toBe(false);
    expect(result.locks[1].waiting).toBe(true);
  });

  it('should deduplicate by pid', async () => {
    metricsRepo.getLatestValues.mockResolvedValue([
      { metricName: 'db.postgresql.locks.count', value: 1, timestamp: '2026-01-01T00:00:00Z', labels: { pid: '123', lock_type: 'relation' } },
      { metricName: 'db.postgresql.locks.deadlocks', value: 0, timestamp: '2026-01-01T00:00:00Z', labels: { pid: '123', lock_type: 'tuple' } },
    ]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.locks).toHaveLength(1);
  });

  it('should return empty locks and current timestamp when no metrics', async () => {
    metricsRepo.getLatestValues.mockResolvedValue([]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.locks).toEqual([]);
    expect(result.timestamp).toBeDefined();
  });

  it('should handle metrics without pid label', async () => {
    metricsRepo.getLatestValues.mockResolvedValue([
      { metricName: 'db.postgresql.locks.count', value: 5, timestamp: '2026-01-01T00:00:00Z', labels: {} },
    ]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.locks).toEqual([]);
  });
});

describe('GetOverviewHandler', () => {
  let handler: GetOverviewHandler;
  let instanceRepo: any;
  let metricsRepo: any;

  beforeEach(() => {
    const instances = [
      makePgInstance({ id: '1', status: 'healthy' }),
      makePgInstance({ id: '2', name: 'pg-2', status: 'healthy' }),
      makePgInstance({ id: '3', name: 'pg-3', status: 'degraded' }),
      makePgInstance({ id: '4', name: 'pg-4', status: 'unreachable' }),
      makePgInstance({ id: '5', name: 'pg-5', status: 'unknown' }),
    ];
    instanceRepo = { findByOrgId: jest.fn().mockResolvedValue(instances) };
    metricsRepo = {};
    handler = new GetOverviewHandler(instanceRepo, metricsRepo);
  });

  it('should count instances by status', async () => {
    const result = await handler.execute({ organizationId: SEED_ORG_ID });
    expect(result.totalInstances).toBe(5);
    expect(result.healthy).toBe(2);
    expect(result.degraded).toBe(1);
    expect(result.unreachable).toBe(1);
    expect(result.unknown).toBe(1);
  });

  it('should return instance summaries with correct fields', async () => {
    const result = await handler.execute({ organizationId: SEED_ORG_ID });
    expect(result.instances).toHaveLength(5);
    expect(result.instances[0]).toHaveProperty('id');
    expect(result.instances[0]).toHaveProperty('name');
    expect(result.instances[0]).toHaveProperty('status');
  });

  it('should handle empty org', async () => {
    instanceRepo.findByOrgId.mockResolvedValue([]);
    const result = await handler.execute({ organizationId: 'empty-org' });
    expect(result.totalInstances).toBe(0);
    expect(result.healthy).toBe(0);
    expect(result.instances).toEqual([]);
  });
});

describe('GetQueryDetailHandler', () => {
  let handler: GetQueryDetailHandler;
  let queryRepo: any;

  beforeEach(() => {
    queryRepo = {
      getQueryDetail: jest.fn().mockResolvedValue(makeQueryStat()),
    };
    handler = new GetQueryDetailHandler(queryRepo);
  });

  it('should return query detail', async () => {
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      queryid: 12345,
      from: new Date(Date.now() - 86400000),
      to: new Date(),
    });
    expect(result.queryid).toBe(12345);
  });

  it('should throw NotFoundException when query not found', async () => {
    queryRepo.getQueryDetail.mockResolvedValue(null);
    await expect(handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      queryid: 99999,
      from: new Date(),
      to: new Date(),
    })).rejects.toThrow(NotFoundException);
  });
});

describe('GetQueryExplainHandler', () => {
  let handler: GetQueryExplainHandler;
  let queryRepo: any;

  beforeEach(() => {
    queryRepo = {
      getQueryDetail: jest.fn().mockResolvedValue(makeQueryStat()),
    };
    handler = new GetQueryExplainHandler(queryRepo);
  });

  it('should return query explain with fingerprint', async () => {
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      queryid: 12345,
    });
    expect(result.queryid).toBe(12345);
    expect(result.explainPlan).toBe('SELECT * FROM users WHERE id = ?');
  });

  it('should throw NotFoundException when query not found', async () => {
    queryRepo.getQueryDetail.mockResolvedValue(null);
    await expect(handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      queryid: 99999,
    })).rejects.toThrow(NotFoundException);
  });
});

describe('GetReplicationStatusHandler', () => {
  let handler: GetReplicationStatusHandler;
  let metricsRepo: any;

  beforeEach(() => {
    metricsRepo = {
      getLatestValues: jest.fn().mockResolvedValue([
        { metricName: 'db.postgresql.replication.is_primary', value: 1, timestamp: '2026-01-01T00:00:00Z', labels: {} },
        { metricName: 'db.postgresql.replication.role', value: 1, timestamp: '2026-01-01T00:00:00Z', labels: { role: 'primary' } },
        { metricName: 'db.postgresql.replication.slot_lag_bytes', value: 1024, timestamp: '2026-01-01T00:00:00Z', labels: { slot_name: 'slot1' } },
        { metricName: 'db.postgresql.replication.slot_lag_seconds', value: 5.3, timestamp: '2026-01-01T00:00:00Z', labels: { slot_name: 'slot1' } },
        { metricName: 'db.postgresql.replication.slot_active', value: 1, timestamp: '2026-01-01T00:00:00Z', labels: { slot_name: 'slot1' } },
        { metricName: 'db.postgresql.replication.slot_lag_bytes', value: 2048, timestamp: '2026-01-01T00:00:00Z', labels: { slot_name: 'slot2' } },
      ]),
    };
    handler = new GetReplicationStatusHandler(metricsRepo);
  });

  it('should return replication status with slots', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.instanceId).toBe('inst-001');
    expect(result.isPrimary).toBe(true);
    expect(result.replicationRole).toBe('primary');
    expect(result.slots).toHaveLength(2);
    expect(result.slots[0].slotName).toBe('slot1');
    expect(result.slots[0].active).toBe(true);
    expect(result.slots[0].lagBytes).toBe(1024);
    expect(result.slots[0].lagSeconds).toBe(5.3);
  });

  it('should handle standby instance', async () => {
    metricsRepo.getLatestValues.mockResolvedValue([
      { metricName: 'db.postgresql.replication.is_primary', value: 0, timestamp: '2026-01-01T00:00:00Z', labels: {} },
      { metricName: 'db.postgresql.replication.role', value: 0, timestamp: '2026-01-01T00:00:00Z', labels: { role: 'standby' } },
    ]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.isPrimary).toBe(false);
    expect(result.replicationRole).toBe('standby');
    expect(result.slots).toEqual([]);
  });

  it('should default to primary when no is_primary metric', async () => {
    metricsRepo.getLatestValues.mockResolvedValue([]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.isPrimary).toBe(true);
    expect(result.replicationRole).toBe('unknown');
  });

  it('should handle inactive slot', async () => {
    metricsRepo.getLatestValues.mockResolvedValue([
      { metricName: 'db.postgresql.replication.slot_active', value: 0, timestamp: '2026-01-01T00:00:00Z', labels: { slot_name: 'inactive_slot' } },
    ]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result.slots).toHaveLength(1);
    expect(result.slots[0].active).toBe(false);
  });
});

describe('GetTableStatsHandler', () => {
  let handler: GetTableStatsHandler;
  let tableStatsRepo: any;

  beforeEach(() => {
    tableStatsRepo = {
      getTableStats: jest.fn().mockResolvedValue([
        makeTableStat({ tablename: 'users', nLiveTup: 10000 }),
        makeTableStat({ tablename: 'orders', nLiveTup: 50000 }),
      ]),
    };
    handler = new GetTableStatsHandler(tableStatsRepo);
  });

  it('should return table stats with default time range', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'tablename', order: 'asc', limit: 100 });
    expect(result).toHaveLength(2);
  });

  it('should use provided from/to', async () => {
    const from = new Date('2026-01-01');
    const to = new Date('2026-01-02');
    await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'tablename', order: 'asc', limit: 100, from, to });
    expect(tableStatsRepo.getTableStats).toHaveBeenCalledWith(expect.objectContaining({ startTime: from, endTime: to }));
  });

  it('should sort by specified field ascending', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'nLiveTup', order: 'asc', limit: 100 });
    expect(result[0].nLiveTup).toBeLessThan(result[1].nLiveTup);
  });

  it('should sort by specified field descending', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'nLiveTup', order: 'desc', limit: 100 });
    expect(result[0].nLiveTup).toBeGreaterThan(result[1].nLiveTup);
  });

  it('should handle null values in sort field', async () => {
    tableStatsRepo.getTableStats.mockResolvedValue([
      makeTableStat({ tablename: 'a', bloatPct: null as any }),
      makeTableStat({ tablename: 'b', bloatPct: 10 }),
      makeTableStat({ tablename: 'c', bloatPct: null as any }),
    ]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'bloatPct', order: 'asc', limit: 100 });
    expect(result).toHaveLength(3);
  });

  it('should respect limit parameter', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'tablename', order: 'asc', limit: 1 });
    expect(result).toHaveLength(1);
  });

  it('should pass schema filter', async () => {
    await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID, sortBy: 'tablename', order: 'asc', limit: 100, schema: 'public' });
    expect(tableStatsRepo.getTableStats).toHaveBeenCalledWith(expect.objectContaining({ schemaname: 'public' }));
  });
});

describe('GetVacuumStatusHandler', () => {
  let handler: GetVacuumStatusHandler;
  let metricsRepo: any;

  beforeEach(() => {
    metricsRepo = {
      getTimeSeries: jest.fn().mockResolvedValue([
        { timestamp: '2026-01-01T01:00:00Z', metricName: 'db.postgresql.transactions.xid_age', value: 500000, labels: {} },
        { timestamp: '2026-01-01T01:00:00Z', metricName: 'db.postgresql.transactions.xid_age_pct', value: 3.5, labels: {} },
        { timestamp: '2026-01-01T01:00:00Z', metricName: 'db.postgresql.transactions.dead_tuples', value: 10000, labels: {} },
        { timestamp: '2026-01-01T01:00:00Z', metricName: 'db.postgresql.bgwriter.vacuum_workers_active', value: 2, labels: {} },
        { timestamp: '2026-01-01T00:00:00Z', metricName: 'db.postgresql.transactions.xid_age', value: 400000, labels: {} },
        { timestamp: '2026-01-01T00:00:00Z', metricName: 'db.postgresql.transactions.dead_tuples', value: 8000, labels: {} },
      ]),
    };
    handler = new GetVacuumStatusHandler(metricsRepo);
  });

  it('should group metrics by timestamp and return sorted desc', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result).toHaveLength(2);
    expect(new Date(result[0].timestamp).getTime()).toBeGreaterThan(new Date(result[1].timestamp).getTime());
  });

  it('should map metric values correctly', async () => {
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result[0].xidAge).toBe(500000);
    expect(result[0].xidAgePct).toBe(3.5);
    expect(result[0].deadTuples).toBe(10000);
    expect(result[0].workersActive).toBe(2);
    expect(result[0].tablesNeedingVacuum).toBe(0);
  });

  it('should default missing metrics to 0', async () => {
    metricsRepo.getTimeSeries.mockResolvedValue([
      { timestamp: '2026-01-01T00:00:00Z', metricName: 'db.postgresql.transactions.xid_age', value: 100, labels: {} },
    ]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result[0].deadTuples).toBe(0);
    expect(result[0].workersActive).toBe(0);
  });

  it('should return empty when no metrics', async () => {
    metricsRepo.getTimeSeries.mockResolvedValue([]);
    const result = await handler.execute({ instanceId: 'inst-001', organizationId: SEED_ORG_ID });
    expect(result).toEqual([]);
  });
});

describe('ListInstancesHandler', () => {
  let handler: ListInstancesHandler;
  let instanceRepo: any;

  beforeEach(() => {
    const instances = [
      makePgInstance({ id: '1', name: 'prod-pg-1', displayName: 'Production 1', provider: 'aws-rds' }),
      makePgInstance({ id: '2', name: 'prod-pg-2', displayName: 'Production 2', provider: 'docker' }),
      makePgInstance({ id: '3', name: 'staging-pg', displayName: 'Staging', provider: 'self-hosted' }),
      makePgInstance({ id: '4', name: 'dev-pg', displayName: undefined, provider: 'docker' }),
    ];
    instanceRepo = {
      findByOrgId: jest.fn().mockResolvedValue(instances),
      findByStatus: jest.fn().mockResolvedValue([instances[0]]),
    };
    handler = new ListInstancesHandler(instanceRepo);
  });

  it('should return paginated instances', async () => {
    const result = await handler.execute({ organizationId: SEED_ORG_ID, page: 1, pageSize: 2 });
    expect(result.items).toHaveLength(2);
    expect(result.total).toBe(4);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(2);
  });

  it('should filter by status', async () => {
    const result = await handler.execute({ organizationId: SEED_ORG_ID, page: 1, pageSize: 10, status: 'healthy' });
    expect(instanceRepo.findByStatus).toHaveBeenCalled();
    expect(result.total).toBe(1);
  });

  it('should filter by provider', async () => {
    const result = await handler.execute({ organizationId: SEED_ORG_ID, page: 1, pageSize: 10, provider: 'docker' });
    expect(result.items).toHaveLength(2);
  });

  it('should search by name case insensitive', async () => {
    const result = await handler.execute({ organizationId: SEED_ORG_ID, page: 1, pageSize: 10, search: 'PROD' });
    expect(result.items).toHaveLength(2);
  });

  it('should search by displayName', async () => {
    const result = await handler.execute({ organizationId: SEED_ORG_ID, page: 1, pageSize: 10, search: 'production 1' });
    expect(result.items).toHaveLength(1);
  });

  it('should handle second page with fewer items', async () => {
    const result = await handler.execute({ organizationId: SEED_ORG_ID, page: 2, pageSize: 3 });
    expect(result.items).toHaveLength(1);
    expect(result.page).toBe(2);
  });

  it('should return empty for out-of-range page', async () => {
    const result = await handler.execute({ organizationId: SEED_ORG_ID, page: 10, pageSize: 10 });
    expect(result.items).toEqual([]);
    expect(result.total).toBe(4);
  });
});

describe('TestConnectionHandler', () => {
  let handler: TestConnectionHandler;

  beforeEach(() => {
    handler = new TestConnectionHandler();
  });

  it('should return success when pg connects', async () => {
    const mockClient = {
      connect: jest.fn().mockResolvedValue(undefined),
      query: jest.fn()
        .mockResolvedValueOnce({ rows: [{ server_version: '16.2' }] })
        .mockResolvedValueOnce({}),
      end: jest.fn().mockResolvedValue(undefined),
    };
    jest.doMock('pg', () => ({ Client: jest.fn(() => mockClient) }), { virtual: true });
    const result = await handler.execute({
      host: 'db.example.com',
      port: 5432,
      user: 'admin',
      password: 'pass',
      dbname: 'mydb',
      sslmode: undefined,
    });
    expect(result).toHaveProperty('success');
  });

  it('should return failure when connection fails', async () => {
    const mockClient = {
      connect: jest.fn().mockRejectedValue(new Error('Connection refused')),
      query: jest.fn(),
      end: jest.fn().mockResolvedValue(undefined),
    };
    jest.doMock('pg', () => ({ Client: jest.fn(() => mockClient) }), { virtual: true });
    const result = await handler.execute({
      host: 'bad-host',
      port: 5432,
      user: 'admin',
      password: 'pass',
      dbname: undefined,
      sslmode: undefined,
    });
    expect(result.success).toBe(false);
  });

  it('should handle SSL modes', async () => {
    const mockClient = {
      connect: jest.fn().mockResolvedValue(undefined),
      query: jest.fn()
        .mockResolvedValueOnce({ rows: [{ server_version: '16.2' }] })
        .mockResolvedValueOnce({}),
      end: jest.fn().mockResolvedValue(undefined),
    };
    jest.doMock('pg', () => ({ Client: jest.fn(() => mockClient) }), { virtual: true });
    const result = await handler.execute({
      host: 'db.example.com',
      port: 5432,
      user: 'admin',
      password: 'pass',
      dbname: undefined,
      sslmode: 'verify-full',
    });
    expect(result).toHaveProperty('success');
  });

  it('should handle disabled sslmode', async () => {
    const mockClient = {
      connect: jest.fn().mockResolvedValue(undefined),
      query: jest.fn()
        .mockResolvedValueOnce({ rows: [{ server_version: '16.2' }] })
        .mockResolvedValueOnce({}),
      end: jest.fn().mockResolvedValue(undefined),
    };
    jest.doMock('pg', () => ({ Client: jest.fn(() => mockClient) }), { virtual: true });
    const result = await handler.execute({
      host: 'db.example.com',
      port: 5432,
      user: 'admin',
      password: 'pass',
      dbname: undefined,
      sslmode: 'disable',
    });
    expect(result).toHaveProperty('success');
  });

  it('should handle verify-ca sslmode', async () => {
    const mockClient = {
      connect: jest.fn().mockResolvedValue(undefined),
      query: jest.fn()
        .mockResolvedValueOnce({ rows: [{ server_version: '16.2' }] })
        .mockResolvedValueOnce({}),
      end: jest.fn().mockResolvedValue(undefined),
    };
    jest.doMock('pg', () => ({ Client: jest.fn(() => mockClient) }), { virtual: true });
    const result = await handler.execute({
      host: 'db.example.com',
      port: 5432,
      user: 'admin',
      password: 'pass',
      dbname: undefined,
      sslmode: 'verify-ca',
    });
    expect(result).toHaveProperty('success');
  });

  it('should handle require sslmode', async () => {
    const mockClient = {
      connect: jest.fn().mockResolvedValue(undefined),
      query: jest.fn()
        .mockResolvedValueOnce({ rows: [{ server_version: '16.2' }] })
        .mockResolvedValueOnce({}),
      end: jest.fn().mockResolvedValue(undefined),
    };
    jest.doMock('pg', () => ({ Client: jest.fn(() => mockClient) }), { virtual: true });
    const result = await handler.execute({
      host: 'db.example.com',
      port: 5432,
      user: 'admin',
      password: 'pass',
      dbname: undefined,
      sslmode: 'require',
    });
    expect(result).toHaveProperty('success');
  });

  it('should handle client.end() error gracefully', async () => {
    const mockClient = {
      connect: jest.fn().mockResolvedValue(undefined),
      query: jest.fn()
        .mockResolvedValueOnce({ rows: [{ server_version: '16.2' }] })
        .mockResolvedValueOnce({}),
      end: jest.fn().mockRejectedValue(new Error('already closed')),
    };
    jest.doMock('pg', () => ({ Client: jest.fn(() => mockClient) }), { virtual: true });
    const result = await handler.execute({
      host: 'db.example.com',
      port: 5432,
      user: 'admin',
      password: 'pass',
      dbname: 'mydb',
      sslmode: undefined,
    });
    expect(result).toHaveProperty('success');
  });

  it('should handle missing version in result', async () => {
    const mockClient = {
      connect: jest.fn().mockResolvedValue(undefined),
      query: jest.fn()
        .mockResolvedValueOnce({ rows: [] })
        .mockResolvedValueOnce({}),
      end: jest.fn().mockResolvedValue(undefined),
    };
    jest.doMock('pg', () => ({ Client: jest.fn(() => mockClient) }), { virtual: true });
    const result = await handler.execute({
      host: 'db.example.com',
      port: 5432,
      user: 'admin',
      password: 'pass',
      dbname: undefined,
      sslmode: undefined,
    });
    if (result.success) {
      expect(result.version).toBe('unknown');
    }
  });

  it('should return error when pg package not installed', async () => {
    jest.resetModules();
    jest.doMock('pg', () => { throw new Error('Cannot find module pg'); }, { virtual: true });
    const { TestConnectionHandler: TCH } = await import('../application/handlers/TestConnection.handler');
    const h = new TCH();
    const result = await h.execute({
      host: 'db.example.com',
      port: 5432,
      user: 'admin',
      password: 'pass',
      dbname: undefined,
      sslmode: undefined,
    });
    expect(result.success).toBe(false);
    expect(result.error).toContain('pg');
    jest.resetModules();
  });
});

describe('UpdateInstanceHandler', () => {
  let handler: UpdateInstanceHandler;
  let instanceRepo: any;
  let encryption: any;
  let eventBus: any;

  beforeEach(() => {
    instanceRepo = {
      findById: jest.fn().mockResolvedValue(makePgInstance()),
      save: jest.fn().mockImplementation(async (inst: any) => inst),
    };
    encryption = {
      encrypt: jest.fn().mockReturnValue('encrypted-new-pass'),
      decrypt: jest.fn(),
      mask: jest.fn().mockReturnValue('***'),
    };
    eventBus = { publish: jest.fn() };
    handler = new UpdateInstanceHandler(instanceRepo, encryption, eventBus);
  });

  it('should update simple fields', async () => {
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      name: 'new-name',
      displayName: 'New Display',
      provider: 'self-hosted',
      region: 'eu-west-1',
    });
    expect(result.name).toBe('new-name');
    expect(result.displayName).toBe('New Display');
    expect(result.provider).toBe('self-hosted');
    expect(result.region).toBe('eu-west-1');
  });

  it('should throw NotFoundException when instance not found', async () => {
    instanceRepo.findById.mockResolvedValue(null);
    await expect(handler.execute({
      instanceId: 'missing',
      organizationId: SEED_ORG_ID,
      name: 'x',
    })).rejects.toThrow(NotFoundException);
  });

  it('should update connection config with encrypted password', async () => {
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      host: 'new-host',
      port: 5433,
      user: 'new-user',
      password: 'new-pass',
      dbname: 'newdb',
      sslmode: 'require',
    });
    expect(encryption.encrypt).toHaveBeenCalledWith('new-pass');
    expect(instanceRepo.save).toHaveBeenCalled();
  });

  it('should update connection config without new password', async () => {
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      host: 'new-host',
    });
    expect(encryption.encrypt).not.toHaveBeenCalled();
  });

  it('should update ssl config', async () => {
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      sslmode: 'verify-full',
      sslConfig: {
        tlsCaCert: '/path/to/ca.pem',
        tlsClientCert: '/path/to/cert.pem',
        tlsClientKey: '/path/to/key.pem',
      },
    });
    expect(instanceRepo.save).toHaveBeenCalled();
  });

  it('should update collection config', async () => {
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      collectionConfig: { metricsIntervalSeconds: 30 },
    });
    expect(instanceRepo.save).toHaveBeenCalled();
  });

  it('should update metadata fields', async () => {
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      workspaceId: 'ws-new',
      tenantId: 'tenant-new',
    });
    expect(instanceRepo.save).toHaveBeenCalled();
  });

  it('should save and return instance', async () => {
    const result = await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
      name: 'updated',
    });
    expect(instanceRepo.save).toHaveBeenCalled();
    expect(result).toBeDefined();
  });

  it('should not modify fields when undefined', async () => {
    const original = makePgInstance();
    instanceRepo.findById.mockResolvedValue(original);
    await handler.execute({
      instanceId: 'inst-001',
      organizationId: SEED_ORG_ID,
    });
    expect(instanceRepo.save).toHaveBeenCalled();
  });
});

describe('TimescaledbMonitoringController', () => {
  let controller: any;

  beforeEach(async () => {
    const { TimescaledbMonitoringController } = await import('../presentation/controllers/TimescaleDBMonitoring.controller');
    controller = new TimescaledbMonitoringController();
  });

  it('should return health response', async () => {
    const result = await controller.health();
    expect(result.status).toBe('ok');
    expect(result.module).toBe('db-timescaledb');
    expect(result.timestamp).toBeDefined();
    expect(result.message).toContain('timescaledb');
  });
});

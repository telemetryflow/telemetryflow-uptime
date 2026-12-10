import { SyncSqliteDatabaseHandler } from '../db-sqlite3/application/handlers/SyncSqliteDatabase.handler';
import { UpdateSqliteDatabaseHandler } from '../db-sqlite3/application/handlers/UpdateSqliteDatabase.handler';
import { DeleteSqliteDatabaseHandler } from '../db-sqlite3/application/handlers/DeleteSqliteDatabase.handler';
import { GetSqliteDatabaseHandler } from '../db-sqlite3/application/handlers/GetSqliteDatabase.handler';
import { GetSqliteOverviewHandler } from '../db-sqlite3/application/handlers/GetSqliteOverview.handler';
import { QuerySqliteDatabasesHandler } from '../db-sqlite3/application/handlers/QuerySqliteDatabases.handler';
import { GetSqliteIntegrityHandler } from '../db-sqlite3/application/handlers/GetSqliteIntegrity.handler';
import { GetSqliteLocksHandler } from '../db-sqlite3/application/handlers/GetSqliteLocks.handler';
import { GetSqliteMetricsHandler } from '../db-sqlite3/application/handlers/GetSqliteMetrics.handler';
import { GetSqlitePragmasHandler } from '../db-sqlite3/application/handlers/GetSqlitePragmas.handler';
import { GetSqliteTablesHandler } from '../db-sqlite3/application/handlers/GetSqliteTables.handler';
import { SyncSqliteMetricsHandler } from '../db-sqlite3/application/handlers/SyncSqliteMetrics.handler';
import { TriggerIntegrityCheckHandler } from '../db-sqlite3/application/handlers/TriggerIntegrityCheck.handler';
import { SyncSqliteDatabaseCommand } from '../db-sqlite3/application/commands/SyncSqliteDatabase.command';
import { UpdateSqliteDatabaseCommand } from '../db-sqlite3/application/commands/UpdateSqliteDatabase.command';
import { DeleteSqliteDatabaseCommand } from '../db-sqlite3/application/commands/DeleteSqliteDatabase.command';
import { GetSqliteDatabaseQuery } from '../db-sqlite3/application/queries/GetSqliteDatabase.query';
import { GetSqliteOverviewQuery } from '../db-sqlite3/application/queries/GetSqliteOverview.query';
import { QuerySqliteDatabasesQuery } from '../db-sqlite3/application/queries/QuerySqliteDatabases.query';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';

const makeDbEntity = (overrides: Record<string, any> = {}) => ({
  id: 'db-001',
  organizationId: SEED_ORG_ID,
  name: 'test.sqlite',
  filePath: '/data/test.sqlite',
  fileSize: 1024,
  journalMode: 'wal',
  pageCount: 256,
  pageSize: 4096,
  utilizationPct: 75,
  status: 'healthy',
  lastSeenAt: new Date('2026-01-01T00:00:00Z'),
  metadata: {},
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  deletedAt: null,
  ...overrides,
});

function createMockRepo() {
  return {
    findById: jest.fn(),
    findByName: jest.fn(),
    findByOrganization: jest.fn(),
    save: jest.fn(),
    delete: jest.fn(),
    countByOrganization: jest.fn(),
    countByStatus: jest.fn(),
  };
}

function makeMockChService() {
  return {
    queryMetrics: jest.fn().mockResolvedValue([]),
    queryIntegrityChecks: jest.fn().mockResolvedValue([]),
    insertMetrics: jest.fn().mockResolvedValue(undefined),
    insertIntegrityChecks: jest.fn().mockResolvedValue(undefined),
  };
}

function makeMockTablesRepo() {
  return {
    findByDatabaseId: jest.fn().mockResolvedValue([]),
  };
}

function makeMockIndexesRepo() {
  return {
    findByDatabaseId: jest.fn().mockResolvedValue([]),
  };
}

describe('SyncSqliteDatabaseHandler', () => {
  let handler: SyncSqliteDatabaseHandler;
  let dbRepo: ReturnType<typeof createMockRepo>;

  beforeEach(() => {
    dbRepo = createMockRepo();
    handler = new SyncSqliteDatabaseHandler(dbRepo as any);
  });

  it('should update existing database when found by name', async () => {
    const existing = makeDbEntity();
    dbRepo.findByName.mockResolvedValue(existing);
    dbRepo.save.mockResolvedValue({ ...existing, fileSize: 2048, status: 'healthy' });

    const command = new SyncSqliteDatabaseCommand(
      SEED_ORG_ID, 'test.sqlite', '/data/test.sqlite',
      2048, 'wal', 512, 4096, 80, { env: 'prod' },
    );

    const result = await handler.execute(command);

    expect(dbRepo.findByName).toHaveBeenCalledWith(SEED_ORG_ID, 'test.sqlite');
    expect(dbRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'db-001',
        fileSize: 2048,
        status: 'healthy',
        lastSeenAt: expect.any(Date),
      }),
    );
    expect(result).toEqual({ id: 'db-001' });
  });

  it('should use existing values when command fields are null', async () => {
    const existing = makeDbEntity({ fileSize: 4096, journalMode: 'delete' });
    dbRepo.findByName.mockResolvedValue(existing);
    dbRepo.save.mockResolvedValue(existing);

    const command = new SyncSqliteDatabaseCommand(
      SEED_ORG_ID, 'test.sqlite', '/data/test.sqlite',
    );

    await handler.execute(command);

    expect(dbRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        fileSize: 4096,
        journalMode: 'delete',
      }),
    );
  });

  it('should create a new database when not found by name', async () => {
    dbRepo.findByName.mockResolvedValue(null);
    const saved = makeDbEntity({ id: 'new-db-001' });
    dbRepo.save.mockResolvedValue(saved);

    const command = new SyncSqliteDatabaseCommand(
      SEED_ORG_ID, 'new.sqlite', '/data/new.sqlite',
      512, 'wal', 128, 4096, 50, { source: 'agent' },
    );

    const result = await handler.execute(command);

    expect(dbRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: SEED_ORG_ID,
        name: 'new.sqlite',
        filePath: '/data/new.sqlite',
        fileSize: 512,
        journalMode: 'wal',
        pageCount: 128,
        pageSize: 4096,
        utilizationPct: 50,
        status: 'healthy',
        lastSeenAt: expect.any(Date),
        metadata: { source: 'agent' },
      }),
    );
    expect(result).toEqual({ id: 'new-db-001' });
  });

  it('should use defaults for new database when optional fields are null', async () => {
    dbRepo.findByName.mockResolvedValue(null);
    dbRepo.save.mockResolvedValue(makeDbEntity({ id: 'def-db' }));

    const command = new SyncSqliteDatabaseCommand(
      SEED_ORG_ID, 'default.db', '/data/default.db',
    );

    await handler.execute(command);

    expect(dbRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        fileSize: 0,
        journalMode: 'wal',
        pageCount: 0,
        pageSize: 4096,
        utilizationPct: 0,
        status: 'healthy',
        metadata: {},
      }),
    );
  });
});

describe('UpdateSqliteDatabaseHandler', () => {
  let handler: UpdateSqliteDatabaseHandler;
  let dbRepo: ReturnType<typeof createMockRepo>;

  beforeEach(() => {
    dbRepo = createMockRepo();
    handler = new UpdateSqliteDatabaseHandler(dbRepo as any);
  });

  it('should update and save when entity exists and orgId matches', async () => {
    const existing = makeDbEntity();
    dbRepo.findById.mockResolvedValue(existing);
    dbRepo.save.mockResolvedValue({ ...existing, name: 'renamed.sqlite' });

    const command = new UpdateSqliteDatabaseCommand(
      'db-001', SEED_ORG_ID, 'renamed.sqlite', undefined,
      2048, 'delete', undefined, undefined, undefined, { updated: true },
    );

    const result = await handler.execute(command);

    expect(dbRepo.findById).toHaveBeenCalledWith('db-001');
    expect(dbRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'db-001',
        name: 'renamed.sqlite',
        fileSize: 2048,
        journalMode: 'delete',
        metadata: { updated: true },
      }),
    );
    expect(result).toEqual({ id: 'db-001' });
  });

  it('should return id without saving when entity not found', async () => {
    dbRepo.findById.mockResolvedValue(null);

    const command = new UpdateSqliteDatabaseCommand(
      'db-999', SEED_ORG_ID, 'x.db',
    );

    const result = await handler.execute(command);

    expect(dbRepo.save).not.toHaveBeenCalled();
    expect(result).toEqual({ id: 'db-999' });
  });

  it('should return id without saving when orgId does not match', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity({ organizationId: 'org-002' }));

    const command = new UpdateSqliteDatabaseCommand(
      'db-001', SEED_ORG_ID, 'x.db',
    );

    const result = await handler.execute(command);

    expect(dbRepo.save).not.toHaveBeenCalled();
    expect(result).toEqual({ id: 'db-001' });
  });

  it('should use existing values for null optional command fields', async () => {
    const existing = makeDbEntity({ name: 'orig.db', fileSize: 4096 });
    dbRepo.findById.mockResolvedValue(existing);
    dbRepo.save.mockResolvedValue(existing);

    const command = new UpdateSqliteDatabaseCommand(
        'db-001', SEED_ORG_ID,
    );

    await handler.execute(command);

    expect(dbRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'orig.db',
        fileSize: 4096,
      }),
    );
  });
});

describe('DeleteSqliteDatabaseHandler', () => {
  let handler: DeleteSqliteDatabaseHandler;
  let dbRepo: ReturnType<typeof createMockRepo>;

  beforeEach(() => {
    dbRepo = createMockRepo();
    handler = new DeleteSqliteDatabaseHandler(dbRepo as any);
  });

  it('should delete when entity exists and orgId matches', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());

    const command = new DeleteSqliteDatabaseCommand('db-001', SEED_ORG_ID);

    await handler.execute(command);

    expect(dbRepo.delete).toHaveBeenCalledWith('db-001');
  });

  it('should not delete when entity not found', async () => {
    dbRepo.findById.mockResolvedValue(null);

    const command = new DeleteSqliteDatabaseCommand('db-999', SEED_ORG_ID);

    await handler.execute(command);

    expect(dbRepo.delete).not.toHaveBeenCalled();
  });

  it('should not delete when orgId does not match', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity({ organizationId: 'org-002' }));

    const command = new DeleteSqliteDatabaseCommand('db-001', SEED_ORG_ID);

    await handler.execute(command);

    expect(dbRepo.delete).not.toHaveBeenCalled();
  });
});

describe('GetSqliteDatabaseHandler', () => {
  let handler: GetSqliteDatabaseHandler;
  let dbRepo: ReturnType<typeof createMockRepo>;

  beforeEach(() => {
    dbRepo = createMockRepo();
    handler = new GetSqliteDatabaseHandler(dbRepo as any);
  });

  it('should return mapped DTO when entity exists and orgId matches', async () => {
    const entity = makeDbEntity();
    dbRepo.findById.mockResolvedValue(entity);

    const query = new GetSqliteDatabaseQuery('db-001', SEED_ORG_ID);
    const result = await handler.execute(query);

    expect(result).toEqual({
      id: 'db-001',
      name: 'test.sqlite',
      filePath: '/data/test.sqlite',
      fileSize: 1024,
      journalMode: 'wal',
      pageCount: 256,
      pageSize: 4096,
      utilizationPct: 75,
      status: 'healthy',
      lastSeenAt: entity.lastSeenAt,
      metadata: {},
      organizationId: SEED_ORG_ID,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  });

  it('should return null when entity not found', async () => {
    dbRepo.findById.mockResolvedValue(null);

    const query = new GetSqliteDatabaseQuery('db-999', SEED_ORG_ID);
    const result = await handler.execute(query);

    expect(result).toBeNull();
  });

  it('should return null when orgId does not match', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity({ organizationId: 'org-002' }));

    const query = new GetSqliteDatabaseQuery('db-001', SEED_ORG_ID);
    const result = await handler.execute(query);

    expect(result).toBeNull();
  });
});

describe('GetSqliteOverviewHandler', () => {
  let handler: GetSqliteOverviewHandler;
  let dbRepo: ReturnType<typeof createMockRepo>;

  beforeEach(() => {
    dbRepo = createMockRepo();
    handler = new GetSqliteOverviewHandler(dbRepo as any);
  });

  it('should return aggregated overview stats', async () => {
    dbRepo.countByOrganization.mockResolvedValue(10);
    dbRepo.countByStatus.mockImplementation(async (_orgId: string, status: string) => {
      if (status === 'healthy') return 7;
      if (status === 'warning') return 2;
      if (status === 'critical') return 1;
      return 0;
    });

    const query = new GetSqliteOverviewQuery(SEED_ORG_ID);
    const result = await handler.execute(query);

    expect(dbRepo.countByOrganization).toHaveBeenCalledWith(SEED_ORG_ID);
    expect(dbRepo.countByStatus).toHaveBeenCalledTimes(3);
    expect(result).toEqual({
      totalInstances: 10,
      healthyInstances: 7,
      warningInstances: 2,
      criticalInstances: 1,
      organizationId: SEED_ORG_ID,
    });
  });

  it('should handle zero counts', async () => {
    dbRepo.countByOrganization.mockResolvedValue(0);
    dbRepo.countByStatus.mockResolvedValue(0);

    const query = new GetSqliteOverviewQuery('org-empty');
    const result = await handler.execute(query);

    expect(result).toEqual({
      totalInstances: 0,
      healthyInstances: 0,
      warningInstances: 0,
      criticalInstances: 0,
      organizationId: 'org-empty',
    });
  });
});

describe('QuerySqliteDatabasesHandler', () => {
  let handler: QuerySqliteDatabasesHandler;
  let dbRepo: ReturnType<typeof createMockRepo>;

  beforeEach(() => {
    dbRepo = createMockRepo();
    handler = new QuerySqliteDatabasesHandler(dbRepo as any);
  });

  it('should return paginated results with defaults', async () => {
    const dbs = Array.from({ length: 25 }, (_, i) =>
      makeDbEntity({ id: `db-${i}`, name: `db${i}.sqlite`, status: 'healthy' }),
    );
    dbRepo.findByOrganization.mockResolvedValue(dbs);

    const query = new QuerySqliteDatabasesQuery(SEED_ORG_ID);
    const result = await handler.execute(query);

    expect(result.total).toBe(25);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.totalPages).toBe(2);
    expect(result.databases).toHaveLength(20);
    expect(result.databases[0]).toEqual(
      expect.objectContaining({ id: 'db-0', name: 'db0.sqlite' }),
    );
  });

  it('should filter by status', async () => {
    const dbs = [
      makeDbEntity({ id: 'db-1', status: 'healthy' }),
      makeDbEntity({ id: 'db-2', status: 'warning' }),
      makeDbEntity({ id: 'db-3', status: 'healthy' }),
    ];
    dbRepo.findByOrganization.mockResolvedValue(dbs);

    const query = new QuerySqliteDatabasesQuery(SEED_ORG_ID, 'healthy');
    const result = await handler.execute(query);

    expect(result.total).toBe(2);
    expect(result.databases).toHaveLength(2);
    expect(result.databases.every((d) => d.status === 'healthy')).toBe(true);
  });

  it('should respect page and limit', async () => {
    const dbs = Array.from({ length: 10 }, (_, i) =>
      makeDbEntity({ id: `db-${i}`, name: `db${i}.sqlite` }),
    );
    dbRepo.findByOrganization.mockResolvedValue(dbs);

    const query = new QuerySqliteDatabasesQuery(SEED_ORG_ID, undefined, 3, 2);
    const result = await handler.execute(query);

    expect(result.page).toBe(3);
    expect(result.limit).toBe(2);
    expect(result.databases).toHaveLength(2);
    expect(result.total).toBe(10);
    expect(result.totalPages).toBe(5);
  });

  it('should map each database to a DTO with expected fields', async () => {
    dbRepo.findByOrganization.mockResolvedValue([makeDbEntity()]);

    const query = new QuerySqliteDatabasesQuery(SEED_ORG_ID);
    const result = await handler.execute(query);

    const dto = result.databases[0];
    expect(dto).toHaveProperty('id');
    expect(dto).toHaveProperty('name');
    expect(dto).toHaveProperty('filePath');
    expect(dto).toHaveProperty('fileSize');
    expect(dto).toHaveProperty('journalMode');
    expect(dto).toHaveProperty('pageCount');
    expect(dto).toHaveProperty('pageSize');
    expect(dto).toHaveProperty('utilizationPct');
    expect(dto).toHaveProperty('status');
    expect(dto).toHaveProperty('lastSeenAt');
    expect(dto).toHaveProperty('metadata');
    expect(dto).toHaveProperty('organizationId');
    expect(dto).toHaveProperty('createdAt');
    expect(dto).toHaveProperty('updatedAt');
  });

  it('should return empty databases array for org with no data', async () => {
    dbRepo.findByOrganization.mockResolvedValue([]);

    const query = new QuerySqliteDatabasesQuery('org-empty');
    const result = await handler.execute(query);

    expect(result.databases).toEqual([]);
    expect(result.total).toBe(0);
    expect(result.totalPages).toBe(0);
  });

  it('should return last page with fewer items', async () => {
    const dbs = Array.from({ length: 5 }, (_, i) =>
      makeDbEntity({ id: `db-${i}` }),
    );
    dbRepo.findByOrganization.mockResolvedValue(dbs);

    const query = new QuerySqliteDatabasesQuery(SEED_ORG_ID, undefined, 2, 3);
    const result = await handler.execute(query);

    expect(result.page).toBe(2);
    expect(result.databases).toHaveLength(2);
    expect(result.totalPages).toBe(2);
  });
});

describe('GetSqliteIntegrityHandler', () => {
  let handler: GetSqliteIntegrityHandler;
  let chService: ReturnType<typeof makeMockChService>;
  let dbRepo: ReturnType<typeof createMockRepo>;

  beforeEach(() => {
    chService = makeMockChService();
    dbRepo = createMockRepo();
    handler = new GetSqliteIntegrityHandler(chService as any, dbRepo as any);
  });

  it('should return integrity checks for valid database', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    chService.queryIntegrityChecks.mockResolvedValue([
      { timestamp: '2026-01-01T00:00:00Z', checkType: 'full', status: 'ok', message: 'ok', errorCount: 0 },
    ]);
    const result = await handler.execute({
      databaseId: 'db-001',
      organizationId: SEED_ORG_ID,
      from: new Date('2026-01-01'),
      to: new Date('2026-01-02'),
    });
    expect(result.checks).toHaveLength(1);
    expect(chService.queryIntegrityChecks).toHaveBeenCalledWith(
      expect.objectContaining({ instanceId: 'db-001', organizationId: SEED_ORG_ID }),
    );
  });

  it('should return empty checks when database not found', async () => {
    dbRepo.findById.mockResolvedValue(null);
    const result = await handler.execute({
      databaseId: 'missing',
      organizationId: SEED_ORG_ID,
      from: new Date(),
      to: new Date(),
    });
    expect(result.checks).toEqual([]);
    expect(chService.queryIntegrityChecks).not.toHaveBeenCalled();
  });

  it('should return empty checks when org mismatch', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity({ organizationId: 'other-org' }));
    const result = await handler.execute({
      databaseId: 'db-001',
      organizationId: SEED_ORG_ID,
      from: new Date(),
      to: new Date(),
    });
    expect(result.checks).toEqual([]);
  });

  it('should pass from/to to chService', async () => {
    const from = new Date('2026-01-01');
    const to = new Date('2026-01-02');
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID, from, to });
    expect(chService.queryIntegrityChecks).toHaveBeenCalledWith(expect.objectContaining({ from, to }));
  });
});

describe('GetSqliteLocksHandler', () => {
  let handler: GetSqliteLocksHandler;
  let dbRepo: ReturnType<typeof createMockRepo>;
  let chService: ReturnType<typeof makeMockChService>;

  beforeEach(() => {
    dbRepo = createMockRepo();
    chService = makeMockChService();
    handler = new GetSqliteLocksHandler(dbRepo as any, chService as any);
  });

  it('should return lock info from metrics', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    chService.queryMetrics.mockResolvedValue([
      { metricName: 'sqlite.lock.wait_count', avgValue: 10, minValue: 0, maxValue: 50 },
      { metricName: 'sqlite.lock.wait_time_ms', avgValue: 250, minValue: 10, maxValue: 1000 },
      { metricName: 'sqlite.lock.contention_count', avgValue: 3, minValue: 0, maxValue: 15 },
    ]);
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    expect(result.locks).toHaveLength(1);
    expect(result.locks[0].lockType).toBe('database');
    expect(result.locks[0].waitCount).toBe(10);
    expect(result.locks[0].waitTimeMs).toBe(250);
    expect(result.locks[0].contentionCount).toBe(3);
  });

  it('should return empty locks when database not found', async () => {
    dbRepo.findById.mockResolvedValue(null);
    const result = await handler.execute({ databaseId: 'missing', organizationId: SEED_ORG_ID });
    expect(result.locks).toEqual([]);
  });

  it('should return empty locks when org mismatch', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity({ organizationId: 'other-org' }));
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    expect(result.locks).toEqual([]);
  });

  it('should return empty locks when chService throws', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    chService.queryMetrics.mockRejectedValue(new Error('CH error'));
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    expect(result.locks).toEqual([]);
  });

  it('should use default 0 values for missing metrics', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    chService.queryMetrics.mockResolvedValue([]);
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    expect(result.locks).toHaveLength(1);
    expect(result.locks[0].waitCount).toBe(0);
    expect(result.locks[0].waitTimeMs).toBe(0);
    expect(result.locks[0].contentionCount).toBe(0);
  });

  it('should use partial metrics with defaults for missing ones', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    chService.queryMetrics.mockResolvedValue([
      { metricName: 'sqlite.lock.wait_count', avgValue: 5, minValue: 0, maxValue: 10 },
    ]);
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    expect(result.locks[0].waitCount).toBe(5);
    expect(result.locks[0].waitTimeMs).toBe(0);
    expect(result.locks[0].contentionCount).toBe(0);
  });
});

describe('GetSqliteMetricsHandler', () => {
  let handler: GetSqliteMetricsHandler;
  let chService: ReturnType<typeof makeMockChService>;

  beforeEach(() => {
    chService = makeMockChService();
    handler = new GetSqliteMetricsHandler(chService as any);
  });

  it('should return metrics grouped by series', async () => {
    chService.queryMetrics.mockResolvedValue([
      { metricName: 'sqlite.page_count', timestamp: '2026-01-01T00:00:00Z', avgValue: 100, minValue: 90, maxValue: 110 },
      { metricName: 'sqlite.page_count', timestamp: '2026-01-01T01:00:00Z', avgValue: 105, minValue: 95, maxValue: 115 },
      { metricName: 'sqlite.db_size', timestamp: '2026-01-01T00:00:00Z', avgValue: 409600, minValue: 400000, maxValue: 420000 },
    ]);
    const result = await handler.execute({
      instanceId: 'db-001',
      organizationId: SEED_ORG_ID,
      metricNames: ['sqlite.page_count', 'sqlite.db_size'],
      from: new Date('2026-01-01'),
      to: new Date('2026-01-02'),
      step: 60,
    });
    expect(result.series).toHaveLength(2);
    expect(result.series[0].metric_name).toBe('sqlite.page_count');
    expect(result.series[0].data).toHaveLength(2);
    expect(result.series[1].metric_name).toBe('sqlite.db_size');
    expect(result.instance_id).toBe('db-001');
    expect(result.step).toBe('60s');
  });

  it('should use 1m table for step >= 60', async () => {
    chService.queryMetrics.mockResolvedValue([]);
    await handler.execute({
      instanceId: 'db-001',
      organizationId: SEED_ORG_ID,
      metricNames: [],
      from: new Date(),
      to: new Date(),
      step: 120,
    });
    expect(chService.queryMetrics).toHaveBeenCalledWith(expect.objectContaining({ table: 'db_sqlite3_metrics_1m' }));
  });

  it('should use raw table for step < 60', async () => {
    chService.queryMetrics.mockResolvedValue([]);
    await handler.execute({
      instanceId: 'db-001',
      organizationId: SEED_ORG_ID,
      metricNames: [],
      from: new Date(),
      to: new Date(),
      step: 15,
    });
    expect(chService.queryMetrics).toHaveBeenCalledWith(expect.objectContaining({ table: 'db_sqlite3_metrics' }));
  });

  it('should use 1h table for step >= 3600', async () => {
    chService.queryMetrics.mockResolvedValue([]);
    await handler.execute({
      instanceId: 'db-001',
      organizationId: SEED_ORG_ID,
      metricNames: [],
      from: new Date(),
      to: new Date(),
      step: 7200,
    });
    expect(chService.queryMetrics).toHaveBeenCalledWith(expect.objectContaining({ table: 'db_sqlite3_metrics_1h' }));
  });

  it('should use 1d table for step >= 86400', async () => {
    chService.queryMetrics.mockResolvedValue([]);
    await handler.execute({
      instanceId: 'db-001',
      organizationId: SEED_ORG_ID,
      metricNames: [],
      from: new Date(),
      to: new Date(),
      step: 86400,
    });
    expect(chService.queryMetrics).toHaveBeenCalledWith(expect.objectContaining({ table: 'db_sqlite3_metrics_1d' }));
  });

  it('should return empty series when no metrics', async () => {
    chService.queryMetrics.mockResolvedValue([]);
    const result = await handler.execute({
      instanceId: 'db-001',
      organizationId: SEED_ORG_ID,
      metricNames: [],
      from: new Date(),
      to: new Date(),
      step: 60,
    });
    expect(result.series).toEqual([]);
  });

  it('should include ISO formatted dates in result', async () => {
    const from = new Date('2026-01-01T00:00:00Z');
    const to = new Date('2026-01-02T00:00:00Z');
    chService.queryMetrics.mockResolvedValue([]);
    const result = await handler.execute({
      instanceId: 'db-001',
      organizationId: SEED_ORG_ID,
      metricNames: [],
      from,
      to,
      step: 60,
    });
    expect(result.from).toBe(from.toISOString());
    expect(result.to).toBe(to.toISOString());
  });
});

describe('GetSqlitePragmasHandler', () => {
  let handler: GetSqlitePragmasHandler;
  let dbRepo: ReturnType<typeof createMockRepo>;

  beforeEach(() => {
    dbRepo = createMockRepo();
    handler = new GetSqlitePragmasHandler(dbRepo as any);
  });

  it('should return pragma values for valid database', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    expect(result).not.toBeNull();
    expect(result!.databaseId).toBe('db-001');
    expect(result!.databaseName).toBe('test.sqlite');
    expect(result!.pragmas).toHaveLength(10);
  });

  it('should include correct pragma values', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    const pragmas = result!.pragmas;
    expect(pragmas.find((p: any) => p.name === 'journal_mode')!.value).toBe('wal');
    expect(pragmas.find((p: any) => p.name === 'page_size')!.value).toBe('4096');
    expect(pragmas.find((p: any) => p.name === 'page_count')!.value).toBe('256');
    expect(pragmas.find((p: any) => p.name === 'database_size')!.value).toBe(String(256 * 4096));
    expect(pragmas.find((p: any) => p.name === 'utilization')!.value).toBe('75%');
  });

  it('should use metadata values for pragmas', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity({
      metadata: { synchronous: 'FULL', cacheSize: '-4000', foreignKeys: 'ON', encoding: 'UTF-8', version: '3.45.0' },
    }));
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    const pragmas = result!.pragmas;
    expect(pragmas.find((p: any) => p.name === 'synchronous')!.value).toBe('FULL');
    expect(pragmas.find((p: any) => p.name === 'version')!.value).toBe('3.45.0');
  });

  it('should use default values for missing metadata', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity({ metadata: {} }));
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    const pragmas = result!.pragmas;
    expect(pragmas.find((p: any) => p.name === 'synchronous')!.value).toBe('NORMAL');
    expect(pragmas.find((p: any) => p.name === 'cache_size')!.value).toBe('-2000');
    expect(pragmas.find((p: any) => p.name === 'foreign_keys')!.value).toBe('ON');
    expect(pragmas.find((p: any) => p.name === 'encoding')!.value).toBe('UTF-8');
    expect(pragmas.find((p: any) => p.name === 'version')!.value).toBe('3.44.2');
  });

  it('should return null when database not found', async () => {
    dbRepo.findById.mockResolvedValue(null);
    const result = await handler.execute({ databaseId: 'missing', organizationId: SEED_ORG_ID });
    expect(result).toBeNull();
  });

  it('should return null when org mismatch', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity({ organizationId: 'other-org' }));
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    expect(result).toBeNull();
  });
});

describe('GetSqliteTablesHandler', () => {
  let handler: GetSqliteTablesHandler;
  let dbRepo: ReturnType<typeof createMockRepo>;
  let tablesRepo: ReturnType<typeof makeMockTablesRepo>;
  let indexesRepo: ReturnType<typeof makeMockIndexesRepo>;

  beforeEach(() => {
    dbRepo = createMockRepo();
    tablesRepo = makeMockTablesRepo();
    indexesRepo = makeMockIndexesRepo();
    handler = new GetSqliteTablesHandler(dbRepo as any, tablesRepo as any, indexesRepo as any);
  });

  it('should return tables and indexes for valid database', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    tablesRepo.findByDatabaseId.mockResolvedValue([
      { id: 't1', tableName: 'users', tableType: 'table', rowCount: 100, columnCount: 5, indexCount: 2, withoutRowid: false, strictMode: false, sqlDefinition: 'CREATE TABLE users ...' },
      { id: 't2', tableName: 'orders', tableType: 'table', rowCount: 500, columnCount: 8, indexCount: 3, withoutRowid: false, strictMode: false, sqlDefinition: 'CREATE TABLE orders ...' },
    ]);
    indexesRepo.findByDatabaseId.mockResolvedValue([
      { id: 'i1', indexName: 'idx_users_id', tableName: 'users', isUnique: true, isPrimary: true, columns: 'id', sqlDefinition: 'CREATE INDEX ...' },
    ]);
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    expect(result.tables).toHaveLength(2);
    expect(result.indexes).toHaveLength(1);
    expect(result.tables[0]).toEqual({
      id: 't1', tableName: 'users', tableType: 'table', rowCount: 100, columnCount: 5, indexCount: 2, withoutRowid: false, strictMode: false, sqlDefinition: 'CREATE TABLE users ...',
    });
    expect(result.indexes[0]).toEqual({
      id: 'i1', indexName: 'idx_users_id', tableName: 'users', isUnique: true, isPrimary: true, columns: 'id', sqlDefinition: 'CREATE INDEX ...',
    });
  });

  it('should return empty arrays when database not found', async () => {
    dbRepo.findById.mockResolvedValue(null);
    const result = await handler.execute({ databaseId: 'missing', organizationId: SEED_ORG_ID });
    expect(result.tables).toEqual([]);
    expect(result.indexes).toEqual([]);
  });

  it('should return empty arrays when org mismatch', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity({ organizationId: 'other-org' }));
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    expect(result.tables).toEqual([]);
    expect(result.indexes).toEqual([]);
  });

  it('should return empty arrays when no tables or indexes', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    tablesRepo.findByDatabaseId.mockResolvedValue([]);
    indexesRepo.findByDatabaseId.mockResolvedValue([]);
    const result = await handler.execute({ databaseId: 'db-001', organizationId: SEED_ORG_ID });
    expect(result.tables).toEqual([]);
    expect(result.indexes).toEqual([]);
  });
});

describe('SyncSqliteMetricsHandler', () => {
  let handler: SyncSqliteMetricsHandler;
  let chService: ReturnType<typeof makeMockChService>;

  beforeEach(() => {
    chService = makeMockChService();
    handler = new SyncSqliteMetricsHandler(chService as any);
  });

  it('should map and insert metrics', async () => {
    await handler.execute({
      instanceId: 'db-001',
      organizationId: SEED_ORG_ID,
      metrics: [
        { metricName: 'sqlite.page_count', metricValue: 256, labels: { db: 'test' } },
        { metricName: 'sqlite.db_size', metricValue: 1048576 },
      ],
    });
    expect(chService.insertMetrics).toHaveBeenCalledTimes(1);
    const records = chService.insertMetrics.mock.calls[0][0];
    expect(records).toHaveLength(2);
    expect(records[0].metric_name).toBe('sqlite.page_count');
    expect(records[0].metric_value).toBe(256);
    expect(records[0].organization_id).toBe(SEED_ORG_ID);
    expect(records[0].instance_id).toBe('db-001');
    expect(records[0].labels).toEqual({ db: 'test' });
    expect(records[1].metric_name).toBe('sqlite.db_size');
    expect(records[1].labels).toEqual({});
  });

  it('should handle empty metrics array', async () => {
    await handler.execute({
      instanceId: 'db-001',
      organizationId: SEED_ORG_ID,
      metrics: [],
    });
    expect(chService.insertMetrics).toHaveBeenCalledWith([]);
  });

  it('should format timestamp correctly', async () => {
    await handler.execute({
      instanceId: 'db-001',
      organizationId: SEED_ORG_ID,
      metrics: [{ metricName: 'test', metricValue: 1 }],
    });
    const records = chService.insertMetrics.mock.calls[0][0];
    expect(records[0].timestamp).not.toContain('T');
    expect(records[0].timestamp).not.toContain('Z');
  });

  it('should use empty workspace_id', async () => {
    await handler.execute({
      instanceId: 'db-001',
      organizationId: SEED_ORG_ID,
      metrics: [{ metricName: 'test', metricValue: 1 }],
    });
    const records = chService.insertMetrics.mock.calls[0][0];
    expect(records[0].workspace_id).toBe('');
  });
});

describe('TriggerIntegrityCheckHandler', () => {
  let handler: TriggerIntegrityCheckHandler;
  let chService: ReturnType<typeof makeMockChService>;
  let dbRepo: ReturnType<typeof createMockRepo>;

  beforeEach(() => {
    chService = makeMockChService();
    dbRepo = createMockRepo();
    handler = new TriggerIntegrityCheckHandler(chService as any, dbRepo as any);
  });

  it('should trigger integrity check and return triggered status', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    const result = await handler.execute({
      databaseId: 'db-001',
      organizationId: SEED_ORG_ID,
      checkType: 'full',
    });
    expect(result.status).toBe('triggered');
    expect(result.message).toContain('full');
    expect(chService.insertIntegrityChecks).toHaveBeenCalledTimes(1);
  });

  it('should return error when database not found', async () => {
    dbRepo.findById.mockResolvedValue(null);
    const result = await handler.execute({
      databaseId: 'missing',
      organizationId: SEED_ORG_ID,
      checkType: 'full',
    });
    expect(result.status).toBe('error');
    expect(result.message).toBe('Database not found');
    expect(chService.insertIntegrityChecks).not.toHaveBeenCalled();
  });

  it('should pass correct data to insertIntegrityChecks', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    await handler.execute({
      databaseId: 'db-001',
      organizationId: SEED_ORG_ID,
      checkType: 'quick',
    });
    const records = chService.insertIntegrityChecks.mock.calls[0][0];
    expect(records).toHaveLength(1);
    expect(records[0].check_type).toBe('quick');
    expect(records[0].status).toBe('triggered');
    expect(records[0].error_count).toBe(0);
    expect(records[0].organization_id).toBe(SEED_ORG_ID);
    expect(records[0].instance_id).toBe('db-001');
    expect(records[0].details).toEqual({ triggered_by: 'api' });
  });

  it('should include database name in integrity check record', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity({ name: 'production.sqlite' }));
    await handler.execute({
      databaseId: 'db-001',
      organizationId: SEED_ORG_ID,
      checkType: 'full',
    });
    const records = chService.insertIntegrityChecks.mock.calls[0][0];
    expect(records[0].message).toContain('production.sqlite');
  });

  it('should format timestamp without T and Z', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    await handler.execute({
      databaseId: 'db-001',
      organizationId: SEED_ORG_ID,
      checkType: 'full',
    });
    const records = chService.insertIntegrityChecks.mock.calls[0][0];
    expect(records[0].timestamp).not.toContain('T');
    expect(records[0].timestamp).not.toContain('Z');
  });

  it('should use empty workspace_id', async () => {
    dbRepo.findById.mockResolvedValue(makeDbEntity());
    await handler.execute({
      databaseId: 'db-001',
      organizationId: SEED_ORG_ID,
      checkType: 'full',
    });
    const records = chService.insertIntegrityChecks.mock.calls[0][0];
    expect(records[0].workspace_id).toBe('');
  });
});

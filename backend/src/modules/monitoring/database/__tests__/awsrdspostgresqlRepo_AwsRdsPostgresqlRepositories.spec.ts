import { RdsPostgresqlMetricsClickHouseRepository } from '../db-aws-rds-postgresql/infrastructure/persistence/clickhouse/rds-postgresql-metrics.clickhouse-repository';
import { RdsPostgresqlQueriesClickHouseRepository } from '../db-aws-rds-postgresql/infrastructure/persistence/clickhouse/rds-postgresql-queries.clickhouse-repository';
import { RdsPostgresqlEventsClickHouseRepository } from '../db-aws-rds-postgresql/infrastructure/persistence/clickhouse/rds-postgresql-events.clickhouse-repository';
import { RdsPostgresqlPiMetricsClickHouseRepository } from '../db-aws-rds-postgresql/infrastructure/persistence/clickhouse/rds-postgresql-pi-metrics.clickhouse-repository';

const SEED_ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const INSTANCE_ID = 'inst-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const QUALIFIED_PREFIX = 'tfo.db_rds_pg_';

function makeClickHouseMock(rows: unknown[] = []) {
  const queryResult = { json: jest.fn().mockResolvedValue(rows) };
  const client = {
    insert: jest.fn().mockResolvedValue(undefined),
    query: jest.fn().mockResolvedValue(queryResult),
  };
  const clickhouse = {
    getClient: jest.fn().mockReturnValue(client),
    qualifyTable: jest.fn().mockImplementation((table: string) => `${QUALIFIED_PREFIX}${table}`),
  };
  return { clickhouse, client, queryResult };
}

function makeAsyncRowsSetter(queryResult: { json: jest.Mock }) {
  return (rows: unknown[]) => {
    queryResult.json.mockResolvedValueOnce(rows);
  };
}

// =============================================================================
// Metrics Repository
// =============================================================================

describe('RdsPostgresqlMetricsClickHouseRepository', () => {
  let repo: RdsPostgresqlMetricsClickHouseRepository;
  let clickhouse: ReturnType<typeof makeClickHouseMock>['clickhouse'];
  let client: ReturnType<typeof makeClickHouseMock>['client'];
  let setRows: (rows: unknown[]) => void;

  beforeEach(() => {
    const mock = makeClickHouseMock();
    clickhouse = mock.clickhouse;
    client = mock.client;
    setRows = makeAsyncRowsSetter(mock.queryResult);
    repo = new RdsPostgresqlMetricsClickHouseRepository(clickhouse as any);
  });

  describe('insertBatch', () => {
    it('should insert metrics via ClickHouse client', async () => {
      const metrics = [
        { organizationId: SEED_ORG_ID, instanceId: INSTANCE_ID, metricName: 'CPUUtilization', value: 50 },
      ];
      await repo.insertBatch(metrics as any);

      expect(client.insert).toHaveBeenCalledWith({
        table: `${QUALIFIED_PREFIX}db_rds_pg_metrics`,
        values: metrics,
        format: 'JSONEachRow',
      });
    });

    it('should skip insertion when array is empty', async () => {
      await repo.insertBatch([]);
      expect(client.insert).not.toHaveBeenCalled();
    });

    it('should log and rethrow on insert error', async () => {
      client.insert.mockRejectedValueOnce(new Error('clickhouse down'));
      await expect(repo.insertBatch([{ metricName: 'x' }] as any)).rejects.toThrow('clickhouse down');
    });
  });

  describe('queryMetrics', () => {
    it('should map rows to RDSPostgreSQLMetricPoint', async () => {
      const rows = [
        { timestamp: '2025-01-01T00:00:00Z', metricName: 'CPUUtilization', value: 75.5, unit: 'Percent', source: 'cloudwatch', dimensions: { a: 'b' } },
      ];
      setRows(rows);

      const result = await repo.queryMetrics({
        organizationId: SEED_ORG_ID,
        instanceId: INSTANCE_ID,
        from: new Date('2025-01-01T00:00:00Z'),
        to: new Date('2025-01-02T00:00:00Z'),
      });

      expect(result).toHaveLength(1);
      expect(result[0].metricName).toBe('CPUUtilization');
      expect(result[0].value).toBe(75.5);
      expect(result[0].unit).toBe('Percent');
      expect(result[0].dimensions).toEqual({ a: 'b' });
    });

    it('should use raw base table when interval is undefined', async () => {
      setRows([]);
      await repo.queryMetrics({
        organizationId: SEED_ORG_ID,
        from: new Date(),
        to: new Date(),
      });
      const queryStr = client.query.mock.calls[0][0].query as string;
      expect(queryStr).toContain(`${QUALIFIED_PREFIX}db_rds_pg_metrics`);
    });

    it('should use 1h rollup table when interval is 1h', async () => {
      setRows([]);
      await repo.queryMetrics({
        organizationId: SEED_ORG_ID,
        from: new Date(),
        to: new Date(),
        interval: '1h',
      });
      const queryStr = client.query.mock.calls[0][0].query as string;
      expect(queryStr).toContain(`${QUALIFIED_PREFIX}db_rds_pg_metrics_1h`);
    });

    it('should auto-select 1d rollup when interval explicitly 1d', async () => {
      setRows([]);
      await repo.queryMetrics({
        organizationId: SEED_ORG_ID,
        from: new Date('2025-01-01T00:00:00Z'),
        to: new Date('2025-02-01T00:00:00Z'),
        interval: '1d',
      });
      const queryStr = client.query.mock.calls[0][0].query as string;
      expect(queryStr).toContain(`${QUALIFIED_PREFIX}db_rds_pg_metrics_1d`);
    });

    it('should include instanceId and metricNames filter params when provided', async () => {
      setRows([]);
      await repo.queryMetrics({
        organizationId: SEED_ORG_ID,
        instanceId: INSTANCE_ID,
        dbInstanceIdentifier: 'pg-1',
        metricNames: ['CPUUtilization', 'FreeableMemory'],
        metricCategory: 'compute',
        source: 'cloudwatch',
        from: new Date(),
        to: new Date(),
      });
      const queryParams = client.query.mock.calls[0][0].query_params;
      expect(queryParams.instanceId).toBe(INSTANCE_ID);
      expect(queryParams.dbInstanceIdentifier).toBe('pg-1');
      expect(queryParams.metricNames).toEqual(['CPUUtilization', 'FreeableMemory']);
      expect(queryParams.metricCategory).toBe('compute');
      expect(queryParams.source).toBe('cloudwatch');
    });

    it('should default non-object dimensions to empty object', async () => {
      setRows([{ timestamp: 't', metricName: 'm', value: 1, unit: 'u', source: 's', dimensions: null }]);
      const result = await repo.queryMetrics({
        organizationId: SEED_ORG_ID,
        from: new Date(),
        to: new Date(),
      });
      expect(result[0].dimensions).toEqual({});
    });
  });

  describe('getLatestMetrics', () => {
    it('should query latest metrics ordered DESC with limit 100', async () => {
      setRows([{ timestamp: 't', metricName: 'm', value: 1, unit: 'u', source: 's', dimensions: {} }]);
      const result = await repo.getLatestMetrics(INSTANCE_ID, SEED_ORG_ID, ['CPUUtilization']);
      expect(result).toHaveLength(1);
      const queryStr = client.query.mock.calls[0][0].query as string;
      expect(queryStr).toContain('ORDER BY timestamp DESC');
      expect(queryStr).toContain('LIMIT 100');
    });
  });

  describe('getMetricStats', () => {
    it('should return aggregated stats with avg/min/max/p95', async () => {
      setRows([{ bucket: '2025-01-01T00:00:00Z', avg_val: '50', min_val: '10', max_val: '90', p95_val: '85' }]);
      const result = await repo.getMetricStats({
        instanceId: INSTANCE_ID,
        organizationId: SEED_ORG_ID,
        metricName: 'CPUUtilization',
        from: new Date(),
        to: new Date(),
        intervalMinutes: 5,
      });
      expect(result[0].avg).toBe(50);
      expect(result[0].min).toBe(10);
      expect(result[0].max).toBe(90);
      expect(result[0].p95).toBe(85);
      expect(result[0].timestamp).toBe('2025-01-01T00:00:00Z');
    });

    it('should default interval to 5 minutes', async () => {
      setRows([]);
      await repo.getMetricStats({
        instanceId: INSTANCE_ID,
        organizationId: SEED_ORG_ID,
        metricName: 'CPUUtilization',
        from: new Date(),
        to: new Date(),
      });
      const queryStr = client.query.mock.calls[0][0].query as string;
      expect(queryStr).toContain('INTERVAL 300 second');
    });
  });
});

// =============================================================================
// Queries Repository
// =============================================================================

describe('RdsPostgresqlQueriesClickHouseRepository', () => {
  let repo: RdsPostgresqlQueriesClickHouseRepository;
  let clickhouse: ReturnType<typeof makeClickHouseMock>['clickhouse'];
  let client: ReturnType<typeof makeClickHouseMock>['client'];
  let setRows: (rows: unknown[]) => void;

  beforeEach(() => {
    const mock = makeClickHouseMock();
    clickhouse = mock.clickhouse;
    client = mock.client;
    setRows = makeAsyncRowsSetter(mock.queryResult);
    repo = new RdsPostgresqlQueriesClickHouseRepository(clickhouse as any);
  });

  describe('insertBatch', () => {
    it('should insert query stats', async () => {
      const stats = [{ queryId: 'q1', calls: 10 }];
      await repo.insertBatch(stats as any);
      expect(client.insert).toHaveBeenCalledWith({
        table: `${QUALIFIED_PREFIX}db_rds_pg_queries`,
        values: stats,
        format: 'JSONEachRow',
      });
    });

    it('should skip empty batch', async () => {
      await repo.insertBatch([]);
      expect(client.insert).not.toHaveBeenCalled();
    });

    it('should rethrow on error', async () => {
      client.insert.mockRejectedValueOnce(new Error('insert failed'));
      await expect(repo.insertBatch([{ queryId: 'q1' }] as any)).rejects.toThrow('insert failed');
    });
  });

  describe('getTopQueries', () => {
    it('should map rows to RDSPostgreSQLQueryRecord with cacheHitRatio', async () => {
      setRows([
        {
          timestamp: 't', instanceId: INSTANCE_ID, dbInstanceIdentifier: 'pg-1',
          queryId: 'q1', queryText: 'SELECT 1', fingerprint: 'fp', dbName: 'app', userName: 'u',
          calls: 100, totalExecTimeMs: 500, meanExecTimeMs: 5, minExecTimeMs: 1, maxExecTimeMs: 10,
          rows: 1000, sharedBlksHit: 80, sharedBlksRead: 20, totalIOTimeMs: 30, cacheHitRatio: '80.00',
        },
      ]);
      const result = await repo.getTopQueries({
        organizationId: SEED_ORG_ID,
        orderBy: 'totalExecTimeMs',
        startTime: new Date(),
        endTime: new Date(),
      });
      expect(result[0].queryId).toBe('q1');
      expect(result[0].cacheHitRatio).toBe(80);
      expect(result[0].calls).toBe(100);
    });

    it('should apply default limit of 25', async () => {
      setRows([]);
      await repo.getTopQueries({
        organizationId: SEED_ORG_ID,
        orderBy: 'calls',
        startTime: new Date(),
        endTime: new Date(),
      });
      const params = client.query.mock.calls[0][0].query_params;
      expect(params.limit).toBe(25);
    });

    it('should fall back to total_exec_time_ms for unknown orderBy', async () => {
      setRows([]);
      await repo.getTopQueries({
        organizationId: SEED_ORG_ID,
        orderBy: 'unknown' as any,
        startTime: new Date(),
        endTime: new Date(),
      });
      const queryStr = client.query.mock.calls[0][0].query as string;
      expect(queryStr).toContain('ORDER BY total_exec_time_ms DESC');
    });

    it('should pass optional filters into query params', async () => {
      setRows([]);
      await repo.getTopQueries({
        organizationId: SEED_ORG_ID,
        instanceId: INSTANCE_ID,
        dbInstanceIdentifier: 'pg-1',
        orderBy: 'calls',
        startTime: new Date(),
        endTime: new Date(),
        limit: 50,
        dbName: 'appdb',
      });
      const params = client.query.mock.calls[0][0].query_params;
      expect(params.instanceId).toBe(INSTANCE_ID);
      expect(params.dbInstanceIdentifier).toBe('pg-1');
      expect(params.limit).toBe(50);
      expect(params.dbName).toBe('appdb');
    });
  });

  describe('getQueryDetail', () => {
    it('should return a single record when found', async () => {
      setRows([
        {
          timestamp: 't', instanceId: INSTANCE_ID, dbInstanceIdentifier: 'pg-1',
          queryId: 'q1', queryText: 'SELECT 1', fingerprint: 'fp', dbName: 'app', userName: 'u',
          calls: 5, totalExecTimeMs: 1, meanExecTimeMs: 0.2, minExecTimeMs: 0.1, maxExecTimeMs: 0.5,
          rows: 5, sharedBlksHit: 5, sharedBlksRead: 0, totalIOTimeMs: 0, cacheHitRatio: '100.00',
        },
      ]);
      const result = await repo.getQueryDetail({
        organizationId: SEED_ORG_ID,
        queryId: 'q1',
        startTime: new Date(),
        endTime: new Date(),
      });
      expect(result).not.toBeNull();
      expect(result!.queryId).toBe('q1');
      expect(result!.cacheHitRatio).toBe(100);
    });

    it('should return null when no rows', async () => {
      setRows([]);
      const result = await repo.getQueryDetail({
        organizationId: SEED_ORG_ID,
        queryId: 'missing',
        startTime: new Date(),
        endTime: new Date(),
      });
      expect(result).toBeNull();
    });
  });

  describe('getQueryTrend', () => {
    it('should map trend rows with toFixed conversions', async () => {
      setRows([
        { bucket: '2025-01-01T00:00:00Z', calls: '10', mean_exec_time_ms: '5.5555', total_exec_time_ms: '55' },
      ]);
      const result = await repo.getQueryTrend({
        organizationId: SEED_ORG_ID,
        queryId: 'q1',
        startTime: new Date(),
        endTime: new Date(),
      });
      expect(result[0].calls).toBe(10);
      expect(result[0].meanExecTimeMs).toBe(5.5555);
      expect(result[0].totalExecTimeMs).toBe(55);
      expect(result[0].timestamp).toBe('2025-01-01T00:00:00Z');
    });
  });
});

// =============================================================================
// Events Repository
// =============================================================================

describe('RdsPostgresqlEventsClickHouseRepository', () => {
  let repo: RdsPostgresqlEventsClickHouseRepository;
  let clickhouse: ReturnType<typeof makeClickHouseMock>['clickhouse'];
  let client: ReturnType<typeof makeClickHouseMock>['client'];
  let setRows: (rows: unknown[]) => void;

  beforeEach(() => {
    const mock = makeClickHouseMock();
    clickhouse = mock.clickhouse;
    client = mock.client;
    setRows = makeAsyncRowsSetter(mock.queryResult);
    repo = new RdsPostgresqlEventsClickHouseRepository(clickhouse as any);
  });

  describe('insertBatch', () => {
    it('should insert events', async () => {
      const events = [{ eventType: 'failover', message: 'm' }];
      await repo.insertBatch(events as any);
      expect(client.insert).toHaveBeenCalledWith({
        table: `${QUALIFIED_PREFIX}db_rds_pg_events`,
        values: events,
        format: 'JSONEachRow',
      });
    });

    it('should skip empty batch', async () => {
      await repo.insertBatch([]);
      expect(client.insert).not.toHaveBeenCalled();
    });

    it('should rethrow on error', async () => {
      client.insert.mockRejectedValueOnce(new Error('boom'));
      await expect(repo.insertBatch([{ eventType: 'x' }] as any)).rejects.toThrow('boom');
    });
  });

  describe('getEvents', () => {
    it('should map event rows including metadata object', async () => {
      // getEvents issues a count query first, then a data query
      setRows([{ total: '1' }]);
      setRows([
        {
          timestamp: 't', instanceId: INSTANCE_ID, dbInstanceIdentifier: 'pg-1',
          eventType: 'failover', message: 'failed over', source: 'rds-event',
          severity: 'warning', metadata: { region: 'us-east-1' },
        },
      ]);
      const result = await repo.getEvents({
        organizationId: SEED_ORG_ID,
        startTime: new Date(),
        endTime: new Date(),
      });
      expect(result.total).toBe(1);
      expect(result.events[0].eventType).toBe('failover');
      expect(result.events[0].metadata).toEqual({ region: 'us-east-1' });
    });

    it('should default non-object metadata to empty object', async () => {
      setRows([{ total: '1' }]);
      setRows([
        {
          timestamp: 't', instanceId: INSTANCE_ID, dbInstanceIdentifier: 'pg-1',
          eventType: 'e', message: 'm', source: 's', severity: 'info', metadata: null,
        },
      ]);
      const result = await repo.getEvents({
        organizationId: SEED_ORG_ID,
        startTime: new Date(),
        endTime: new Date(),
      });
      expect(result.events[0].metadata).toEqual({});
    });
  });

  describe('getRecentEvents', () => {
    it('should default limit to 50', async () => {
      setRows([]);
      await repo.getRecentEvents({ organizationId: SEED_ORG_ID });
      const params = client.query.mock.calls[0][0].query_params;
      expect(params.limit).toBe(50);
    });

    it('should pass eventTypes filter when provided', async () => {
      setRows([]);
      await repo.getRecentEvents({
        organizationId: SEED_ORG_ID,
        eventTypes: ['failover', 'maintenance'],
        limit: 10,
      });
      const params = client.query.mock.calls[0][0].query_params;
      expect(params.limit).toBe(10);
      expect(params.eventTypes).toEqual(['failover', 'maintenance']);
    });
  });

  describe('countByEventType', () => {
    it('should map counts to numbers', async () => {
      setRows([{ eventType: 'failover', count: '3' }, { eventType: 'maintenance', count: '7' }]);
      const result = await repo.countByEventType({
        organizationId: SEED_ORG_ID,
        startTime: new Date(),
        endTime: new Date(),
      });
      expect(result).toEqual([
        { eventType: 'failover', count: 3 },
        { eventType: 'maintenance', count: 7 },
      ]);
    });

    it('should include instanceId filter when provided', async () => {
      setRows([]);
      await repo.countByEventType({
        organizationId: SEED_ORG_ID,
        instanceId: INSTANCE_ID,
        startTime: new Date(),
        endTime: new Date(),
      });
      const params = client.query.mock.calls[0][0].query_params;
      expect(params.instanceId).toBe(INSTANCE_ID);
    });
  });
});

// =============================================================================
// PI Metrics Repository
// =============================================================================

describe('RdsPostgresqlPiMetricsClickHouseRepository', () => {
  let repo: RdsPostgresqlPiMetricsClickHouseRepository;
  let clickhouse: ReturnType<typeof makeClickHouseMock>['clickhouse'];
  let client: ReturnType<typeof makeClickHouseMock>['client'];
  let setRows: (rows: unknown[]) => void;

  beforeEach(() => {
    const mock = makeClickHouseMock();
    clickhouse = mock.clickhouse;
    client = mock.client;
    setRows = makeAsyncRowsSetter(mock.queryResult);
    repo = new RdsPostgresqlPiMetricsClickHouseRepository(clickhouse as any);
  });

  describe('insertBatch', () => {
    it('should insert PI metrics', async () => {
      const metrics = [{ metricName: 'db.load.avg', value: 1.5 }];
      await repo.insertBatch(metrics as any);
      expect(client.insert).toHaveBeenCalledWith({
        table: `${QUALIFIED_PREFIX}db_rds_pg_pi_metrics`,
        values: metrics,
        format: 'JSONEachRow',
      });
    });

    it('should skip empty batch', async () => {
      await repo.insertBatch([]);
      expect(client.insert).not.toHaveBeenCalled();
    });

    it('should rethrow on error', async () => {
      client.insert.mockRejectedValueOnce(new Error('pi insert failed'));
      await expect(repo.insertBatch([{ metricName: 'x' }] as any)).rejects.toThrow('pi insert failed');
    });
  });

  describe('queryMetrics', () => {
    it('should map PI metric rows including dimensionGroup and dimensionValue', async () => {
      setRows([
        {
          timestamp: 't', metricName: 'db.load.avg', dimensionGroup: 'db.sql',
          dimensionValue: 'query-1', value: 2.5, dimensions: { db: 'app' },
        },
      ]);
      const result = await repo.queryMetrics({
        organizationId: SEED_ORG_ID,
        instanceId: INSTANCE_ID,
        from: new Date(),
        to: new Date(),
      });
      expect(result[0].metricName).toBe('db.load.avg');
      expect(result[0].dimensionGroup).toBe('db.sql');
      expect(result[0].dimensionValue).toBe('query-1');
      expect(result[0].value).toBe(2.5);
      expect(result[0].dimensions).toEqual({ db: 'app' });
    });

    it('should apply metricName and dimensionGroup filters when provided', async () => {
      setRows([]);
      await repo.queryMetrics({
        organizationId: SEED_ORG_ID,
        instanceId: INSTANCE_ID,
        metricName: 'db.load.avg',
        dimensionGroup: 'db.wait_event',
        from: new Date(),
        to: new Date(),
      });
      const params = client.query.mock.calls[0][0].query_params;
      expect(params.metricName).toBe('db.load.avg');
      expect(params.dimensionGroup).toBe('db.wait_event');
    });

    it('should default non-object dimensions to empty object', async () => {
      setRows([{ timestamp: 't', metricName: 'm', dimensionGroup: 'g', dimensionValue: 'v', value: 1, dimensions: null }]);
      const result = await repo.queryMetrics({
        organizationId: SEED_ORG_ID,
        instanceId: INSTANCE_ID,
        from: new Date(),
        to: new Date(),
      });
      expect(result[0].dimensions).toEqual({});
    });

    it('should use rollup table for 1m interval', async () => {
      setRows([]);
      await repo.queryMetrics({
        organizationId: SEED_ORG_ID,
        instanceId: INSTANCE_ID,
        from: new Date(),
        to: new Date(),
        interval: '1m',
      });
      const queryStr = client.query.mock.calls[0][0].query as string;
      expect(queryStr).toContain(`${QUALIFIED_PREFIX}db_rds_pg_pi_metrics_1m`);
    });
  });

  describe('getTopSQL', () => {
    it('should map top SQL digests with rounded load values', async () => {
      setRows([
        { queryDigest: 'SELECT *', totalLoad: '10.55555', avgLoad: '1.055555', executions: '10' },
      ]);
      const result = await repo.getTopSQL({
        organizationId: SEED_ORG_ID,
        instanceId: INSTANCE_ID,
        from: new Date(),
        to: new Date(),
      });
      expect(result[0].queryDigest).toBe('SELECT *');
      expect(result[0].totalLoad).toBe(10.5556);
      expect(result[0].avgLoad).toBe(1.0556);
      expect(result[0].executions).toBe(10);
    });

    it('should default limit to 25', async () => {
      setRows([]);
      await repo.getTopSQL({
        organizationId: SEED_ORG_ID,
        instanceId: INSTANCE_ID,
        from: new Date(),
        to: new Date(),
      });
      const params = client.query.mock.calls[0][0].query_params;
      expect(params.limit).toBe(25);
    });
  });

  describe('getWaitEvents', () => {
    it('should map wait event rows with rounded percentage', async () => {
      setRows([
        { waitEventType: 'Lock', waitEvent: 'advisory', totalLoad: '50.5555', percentage: '33.3333' },
      ]);
      const result = await repo.getWaitEvents({
        organizationId: SEED_ORG_ID,
        instanceId: INSTANCE_ID,
        from: new Date(),
        to: new Date(),
      });
      expect(result[0].waitEventType).toBe('Lock');
      expect(result[0].waitEvent).toBe('advisory');
      expect(result[0].totalLoad).toBe(50.5555);
      expect(result[0].percentage).toBe(33.33);
    });
  });

  describe('getLatestMetrics', () => {
    it('should query latest PI metrics ordered DESC with limit 100', async () => {
      setRows([{ timestamp: 't', metricName: 'm', dimensionGroup: 'g', dimensionValue: 'v', value: 1, dimensions: {} }]);
      const result = await repo.getLatestMetrics(INSTANCE_ID, SEED_ORG_ID, ['db.load.avg']);
      expect(result).toHaveLength(1);
      const queryStr = client.query.mock.calls[0][0].query as string;
      expect(queryStr).toContain('ORDER BY timestamp DESC');
      expect(queryStr).toContain('LIMIT 100');
    });
  });
});

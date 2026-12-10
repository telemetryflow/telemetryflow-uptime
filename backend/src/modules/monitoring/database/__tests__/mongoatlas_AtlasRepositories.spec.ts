/**
 * Atlas ClickHouse Repositories — Unit Tests
 *
 * Covers:
 *  - AtlasMetricsClickhouseRepository.queryMetrics / insertMetricsBatch / selectTableForRange
 *  - AtlasQueriesClickhouseRepository.listSlowQueries / queryTargetingRatios / insertQueriesBatch
 */
import {
  AtlasMetricsClickhouseRepository,
} from '../db-mongodb-atlas/infrastructure/persistence/repositories/AtlasMetricsClickhouseRepository';
import {
  AtlasQueriesClickhouseRepository,
} from '../db-mongodb-atlas/infrastructure/persistence/repositories/AtlasQueriesClickhouseRepository';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeClickhouseService(rows: unknown[] = []) {
  const jsonMock = jest.fn().mockResolvedValue(rows);
  const queryMock = jest.fn().mockResolvedValue({ json: jsonMock });
  const insertMock = jest.fn().mockResolvedValue(undefined);
  const client = { query: queryMock, insert: insertMock };
  const svc = {
    getClient: () => client,
    qualifyTable: (t: string) => `telemetryflow_db.${t}`,
  } as any;
  return { svc, client, queryMock, insertMock, jsonMock };
}

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const CONN_ID = 'c0000000-0000-0000-0000-000000000002';
const from = new Date('2026-01-01T00:00:00.000Z');
const to = new Date('2026-01-01T06:00:00.000Z');

// ---------------------------------------------------------------------------
// AtlasMetricsClickhouseRepository
// ---------------------------------------------------------------------------

describe('AtlasMetricsClickhouseRepository', () => {
  describe('selectTableForRange', () => {
    let repo: AtlasMetricsClickhouseRepository;

    beforeEach(() => {
      const { svc } = makeClickhouseService();
      repo = new AtlasMetricsClickhouseRepository(svc);
    });

    it('returns raw table for range <= 6h', () => {
      const f = new Date('2026-01-01T00:00:00Z');
      const t = new Date('2026-01-01T05:59:00Z');
      expect(repo.selectTableForRange(f, t)).toBe('db_mongodb_atlas_metrics');
    });

    it('returns _1m table for 6 < range <= 48h', () => {
      const f = new Date('2026-01-01T00:00:00Z');
      const t = new Date('2026-01-02T06:00:00Z');
      expect(repo.selectTableForRange(f, t)).toBe('db_mongodb_atlas_metrics_1m');
    });

    it('returns _1h table for 48h < range <= 30d', () => {
      const f = new Date('2026-01-01T00:00:00Z');
      const t = new Date('2026-01-20T00:00:00Z');
      expect(repo.selectTableForRange(f, t)).toBe('db_mongodb_atlas_metrics_1h');
    });

    it('returns _1d table for range > 30d', () => {
      const f = new Date('2025-12-01T00:00:00Z');
      const t = new Date('2026-01-10T00:00:00Z');
      expect(repo.selectTableForRange(f, t)).toBe('db_mongodb_atlas_metrics_1d');
    });
  });

  describe('queryMetrics', () => {
    it('passes parseDateTime64BestEffort ISO strings to ClickHouse', async () => {
      const row = {
        timestamp: '2026-01-01 01:00:00.000',
        measurement_name: 'CONNECTIONS',
        avg_value: 42,
        min_value: 10,
        max_value: 80,
        count: 60,
      };
      const { svc, queryMock, jsonMock } = makeClickhouseService([row]);
      jsonMock.mockResolvedValue([row]);
      const repo = new AtlasMetricsClickhouseRepository(svc);

      const result = await repo.queryMetrics({
        connectionId: CONN_ID,
        organizationId: ORG_ID,
        measurementNames: ['CONNECTIONS'],
        from,
        to,
        table: 'db_mongodb_atlas_metrics',
      });

      expect(queryMock).toHaveBeenCalledTimes(1);
      const call = queryMock.mock.calls[0][0];

      // CRITICAL: must use ISO strings, not space-separated format
      expect(call.query_params.fromTime).toBe(from.toISOString());
      expect(call.query_params.toTime).toBe(to.toISOString());

      // SQL must use parseDateTime64BestEffort, not raw DateTime64 cast
      expect(call.query).toContain('parseDateTime64BestEffort({fromTime:String}, 3)');
      expect(call.query).toContain('parseDateTime64BestEffort({toTime:String}, 3)');

      expect(result).toHaveLength(1);
      expect(result[0].avgValue).toBe(42);
    });

    it('adds clusterName filter when provided', async () => {
      const { svc, queryMock, jsonMock } = makeClickhouseService([]);
      jsonMock.mockResolvedValue([]);
      const repo = new AtlasMetricsClickhouseRepository(svc);

      await repo.queryMetrics({
        connectionId: CONN_ID,
        organizationId: ORG_ID,
        clusterName: 'prod-cluster',
        measurementNames: ['CPU'],
        from,
        to,
        table: 'db_mongodb_atlas_metrics',
      });

      const call = queryMock.mock.calls[0][0];
      expect(call.query).toContain('cluster_name = {clusterName:String}');
      expect(call.query_params.clusterName).toBe('prod-cluster');
    });

    it('returns empty array when ClickHouse returns no rows', async () => {
      const { svc, jsonMock } = makeClickhouseService([]);
      jsonMock.mockResolvedValue([]);
      const repo = new AtlasMetricsClickhouseRepository(svc);

      const result = await repo.queryMetrics({
        connectionId: CONN_ID,
        organizationId: ORG_ID,
        measurementNames: [],
        from,
        to,
        table: 'db_mongodb_atlas_metrics',
      });

      expect(result).toEqual([]);
    });
  });

  describe('insertMetricsBatch', () => {
    it('calls client.insert with correct table and format', async () => {
      const { svc, insertMock } = makeClickhouseService();
      const repo = new AtlasMetricsClickhouseRepository(svc);

      const records = [
        {
          timestamp: '2026-01-01T00:00:00.000Z',
          organization_id: ORG_ID,
          workspace_id: 'w1',
          connection_id: CONN_ID,
          cluster_name: 'prod',
          process_id: 'proc-1',
          measurement_name: 'CONNECTIONS',
          measurement_value: 42,
          units: 'SCALAR',
          labels: {},
        },
      ];

      await repo.insertMetricsBatch(records);

      expect(insertMock).toHaveBeenCalledWith(
        expect.objectContaining({
          table: 'telemetryflow_db.db_mongodb_atlas_metrics',
          format: 'JSONEachRow',
        }),
      );
    });

    it('is a no-op when records array is empty', async () => {
      const { svc, insertMock } = makeClickhouseService();
      const repo = new AtlasMetricsClickhouseRepository(svc);

      await repo.insertMetricsBatch([]);

      expect(insertMock).not.toHaveBeenCalled();
    });

    it('propagates errors from ClickHouse client', async () => {
      const { svc, client } = makeClickhouseService();
      jest.spyOn(client, 'insert').mockRejectedValue(new Error('CH unavailable'));
      const repo = new AtlasMetricsClickhouseRepository(svc);

      await expect(
        repo.insertMetricsBatch([
          {
            timestamp: '2026-01-01T00:00:00.000Z',
            organization_id: ORG_ID,
            workspace_id: 'w1',
            connection_id: CONN_ID,
            cluster_name: 'prod',
            process_id: 'proc-1',
            measurement_name: 'CPU',
            measurement_value: 75,
            units: 'PERCENT',
            labels: {},
          },
        ]),
      ).rejects.toThrow('CH unavailable');
    });
  });
});

// ---------------------------------------------------------------------------
// AtlasQueriesClickhouseRepository
// ---------------------------------------------------------------------------

describe('AtlasQueriesClickhouseRepository', () => {
  describe('listSlowQueries', () => {
    it('passes parseDateTime64BestEffort ISO strings', async () => {
      const { svc, queryMock, jsonMock } = makeClickhouseService([]);
      // First call = count, second call = data
      jsonMock
        .mockResolvedValueOnce([{ total: '5' }])
        .mockResolvedValueOnce([]);
      const repo = new AtlasQueriesClickhouseRepository(svc);

      await repo.listSlowQueries({
        connectionId: CONN_ID,
        organizationId: ORG_ID,
        from,
        to,
      });

      const countCall = queryMock.mock.calls[0][0];
      expect(countCall.query_params.fromTime).toBe(from.toISOString());
      expect(countCall.query_params.toTime).toBe(to.toISOString());
      expect(countCall.query).toContain('parseDateTime64BestEffort({fromTime:String}, 3)');
      expect(countCall.query).toContain('parseDateTime64BestEffort({toTime:String}, 3)');
    });

    it('applies optional threshold filter', async () => {
      const { svc, queryMock, jsonMock } = makeClickhouseService([]);
      jsonMock
        .mockResolvedValueOnce([{ total: '0' }])
        .mockResolvedValueOnce([]);
      const repo = new AtlasQueriesClickhouseRepository(svc);

      await repo.listSlowQueries({
        connectionId: CONN_ID,
        organizationId: ORG_ID,
        from,
        to,
        threshold: 100,
      });

      const countCall = queryMock.mock.calls[0][0];
      expect(countCall.query).toContain('avg_execution_time_ms >= {threshold:Float64}');
      expect(countCall.query_params.threshold).toBe(100);
    });

    it('returns empty items when total is 0', async () => {
      const { svc, jsonMock } = makeClickhouseService([]);
      jsonMock
        .mockResolvedValueOnce([{ total: '0' }])
        .mockResolvedValueOnce([]);
      const repo = new AtlasQueriesClickhouseRepository(svc);

      const result = await repo.listSlowQueries({
        connectionId: CONN_ID,
        organizationId: ORG_ID,
        from,
        to,
      });

      expect(result.total).toBe(0);
      expect(result.items).toEqual([]);
    });

    it('maps rows to AtlasSlowQueryResult shape', async () => {
      const row = {
        timestamp: '2026-01-01 00:00:00.000',
        namespace: 'mydb.orders',
        query_hash: 'abc123',
        query_text: 'find orders',
        exec_count: '10',
        total_execution_time_ms: '500',
        avg_execution_time_ms: '50',
        max_execution_time_ms: '120',
        docs_examined: '1000',
        docs_returned: '10',
        sort_spec: '',
        indexes_used: 'order_idx',
      };
      const { svc, jsonMock } = makeClickhouseService([]);
      jsonMock
        .mockResolvedValueOnce([{ total: '1' }])
        .mockResolvedValueOnce([row]);
      const repo = new AtlasQueriesClickhouseRepository(svc);

      const result = await repo.listSlowQueries({
        connectionId: CONN_ID,
        organizationId: ORG_ID,
        from,
        to,
      });

      expect(result.total).toBe(1);
      expect(result.items[0]).toMatchObject({
        namespace: 'mydb.orders',
        query_hash: 'abc123',
        exec_count: 10,
        avg_execution_time_ms: 50,
      });
    });
  });

  describe('queryTargetingRatios', () => {
    it('applies clusterName filter when provided', async () => {
      const { svc, queryMock, jsonMock } = makeClickhouseService([]);
      jsonMock
        .mockResolvedValueOnce([{ total: '0' }])
        .mockResolvedValueOnce([]);
      const repo = new AtlasQueriesClickhouseRepository(svc);

      await repo.queryTargetingRatios({
        connectionId: CONN_ID,
        organizationId: ORG_ID,
        clusterName: 'prod-cluster',
        from,
        to,
      });

      const call = queryMock.mock.calls[0][0];
      expect(call.query).toContain('cluster_name = {clusterName:String}');
      expect(call.query_params.clusterName).toBe('prod-cluster');
    });

    it('uses parseDateTime64BestEffort and raw ISO for targeting ratios query', async () => {
      const { svc, queryMock, jsonMock } = makeClickhouseService([]);
      jsonMock
        .mockResolvedValueOnce([{ total: '2' }])
        .mockResolvedValueOnce([]);
      const repo = new AtlasQueriesClickhouseRepository(svc);

      await repo.queryTargetingRatios({
        connectionId: CONN_ID,
        organizationId: ORG_ID,
        from,
        to,
      });

      const countCall = queryMock.mock.calls[0][0];
      expect(countCall.query_params.fromTime).toBe(from.toISOString());
      expect(countCall.query).toContain('parseDateTime64BestEffort({fromTime:String}, 3)');
    });
  });
});

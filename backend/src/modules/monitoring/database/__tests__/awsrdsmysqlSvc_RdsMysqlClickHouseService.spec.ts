/**
 * RdsMysqlClickHouseService — Unit Tests
 *
 * Covers:
 *  - insertMetrics / insertQueries / insertEvents / insertPiMetrics:
 *      * early return on empty arrays
 *      * correct table + format delegation
 *      * error propagation
 *  - queryMetrics: step suffix routing (raw / _1m / _1h / _1d),
 *      metricNames/source filter branching, JSONEachRow parsing
 *  - queryTopQueries: count + paginated rows, total coercion via Number()
 *  - queryEvents: category filter branching, default pagination
 *  - queryPiMetrics: dimensionGroup filter branching
 *
 * The ClickHouse client is mocked so no network/DB is required.
 */
import { RdsMysqlClickHouseService } from '../db-aws-rds-mysql/infrastructure/services/RdsMysqlClickHouse.service';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const INSTANCE_ID = 'inst-001';

function makeChMock() {
  const jsonMock = jest.fn();
  const queryMock = jest.fn().mockResolvedValue({ json: jsonMock });
  const insertMock = jest.fn().mockResolvedValue(undefined);
  const client = { query: queryMock, insert: insertMock };
  const ch: any = {
    getClient: jest.fn().mockReturnValue(client),
  };
  return { ch, client, queryMock, insertMock, jsonMock };
}

const from = new Date('2026-01-01T00:00:00.000Z');
const to = new Date('2026-01-01T01:00:00.000Z');

describe('RdsMysqlClickHouseService', () => {
  let service: RdsMysqlClickHouseService;
  let mocks: ReturnType<typeof makeChMock>;

  beforeEach(() => {
    mocks = makeChMock();
    service = new RdsMysqlClickHouseService(mocks.ch);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ---------------------------------------------------------------------
  // Inserts
  // ---------------------------------------------------------------------

  describe('insertMetrics', () => {
    it('is a no-op when rows is empty', async () => {
      await service.insertMetrics([]);
      expect(mocks.insertMock).not.toHaveBeenCalled();
    });

    it('inserts into db_rds_mysql_metrics with JSONEachRow', async () => {
      const rows = [{ timestamp: '2026-01-01T00:00:00.000Z', organization_id: ORG_ID }];
      await service.insertMetrics(rows);

      expect(mocks.insertMock).toHaveBeenCalledWith({
        table: 'telemetryflow_db.db_rds_mysql_metrics',
        values: rows,
        format: 'JSONEachRow',
      });
    });

    it('honors CLICKHOUSE_DB env var when set', async () => {
      process.env.CLICKHOUSE_DB = 'custom_db';
      await service.insertMetrics([{ x: 1 }]);
      expect(mocks.insertMock).toHaveBeenCalledWith(
        expect.objectContaining({ table: 'custom_db.db_rds_mysql_metrics' }),
      );
      delete process.env.CLICKHOUSE_DB;
    });

    it('propagates client errors', async () => {
      mocks.insertMock.mockRejectedValue(new Error('CH insert failed'));
      await expect(service.insertMetrics([{ x: 1 }])).rejects.toThrow('CH insert failed');
    });
  });

  describe('insertQueries', () => {
    it('is a no-op when rows is empty', async () => {
      await service.insertQueries([]);
      expect(mocks.insertMock).not.toHaveBeenCalled();
    });

    it('inserts into db_rds_mysql_queries', async () => {
      await service.insertQueries([{ query_digest: 'SELECT 1' }]);
      expect(mocks.insertMock).toHaveBeenCalledWith(
        expect.objectContaining({ table: 'telemetryflow_db.db_rds_mysql_queries' }),
      );
    });
  });

  describe('insertEvents', () => {
    it('is a no-op when rows is empty', async () => {
      await service.insertEvents([]);
      expect(mocks.insertMock).not.toHaveBeenCalled();
    });

    it('inserts into db_rds_mysql_events', async () => {
      await service.insertEvents([{ event_type: 'restart' }]);
      expect(mocks.insertMock).toHaveBeenCalledWith(
        expect.objectContaining({ table: 'telemetryflow_db.db_rds_mysql_events' }),
      );
    });
  });

  describe('insertPiMetrics', () => {
    it('is a no-op when rows is empty', async () => {
      await service.insertPiMetrics([]);
      expect(mocks.insertMock).not.toHaveBeenCalled();
    });

    it('inserts into db_rds_mysql_pi_metrics', async () => {
      await service.insertPiMetrics([{ dimension: 'cpu' }]);
      expect(mocks.insertMock).toHaveBeenCalledWith(
        expect.objectContaining({ table: 'telemetryflow_db.db_rds_mysql_pi_metrics' }),
      );
    });
  });

  // ---------------------------------------------------------------------
  // queryMetrics — MV suffix routing
  // ---------------------------------------------------------------------

  describe('queryMetrics', () => {
    it('queries raw table when step is not 1m/1h/1d', async () => {
      mocks.jsonMock.mockResolvedValue([]);

      await service.queryMetrics(ORG_ID, INSTANCE_ID, ['CPUUtilization'], from, to, '30s');

      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.table ?? call.query).toBeDefined();
      // Raw table path: "db_rds_mysql_metrics" appears once, and no MV suffix follows.
      expect(call.query).toContain('telemetryflow_db.db_rds_mysql_metrics ');
      expect(call.query).not.toMatch(/db_rds_mysql_metrics_(1m|1h|1d)/);
      expect(call.query).toContain('value as value');
      expect(call.query_params).toEqual(expect.objectContaining({ orgId: ORG_ID, instanceId: INSTANCE_ID }));
    });

    it('routes to _1m MV when step=1m and uses avg_value column', async () => {
      mocks.jsonMock.mockResolvedValue([]);

      await service.queryMetrics(ORG_ID, INSTANCE_ID, ['CPU'], from, to, '1m');

      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('db_rds_mysql_metrics_1m');
      expect(call.query).toContain('avg_value as value');
    });

    it('routes to _1h MV when step=1h', async () => {
      mocks.jsonMock.mockResolvedValue([]);

      await service.queryMetrics(ORG_ID, INSTANCE_ID, [], from, to, '1h');

      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('db_rds_mysql_metrics_1h');
      expect(call.query).toContain('avg_value as value');
    });

    it('routes to _1d MV when step=1d', async () => {
      mocks.jsonMock.mockResolvedValue([]);

      await service.queryMetrics(ORG_ID, INSTANCE_ID, [], from, to, '1d');

      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('db_rds_mysql_metrics_1d');
    });

    it('appends metricNames filter when list is non-empty', async () => {
      mocks.jsonMock.mockResolvedValue([]);

      await service.queryMetrics(ORG_ID, INSTANCE_ID, ['CPU', 'MEM'], from, to, '1m');

      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('metric_name IN ({metricNames:Array(String)})');
      expect(call.query_params.metricNames).toEqual(['CPU', 'MEM']);
    });

    it('omits metricNames filter when list is empty', async () => {
      mocks.jsonMock.mockResolvedValue([]);

      await service.queryMetrics(ORG_ID, INSTANCE_ID, [], from, to, '1m');

      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).not.toContain('metric_name IN');
      expect(call.query_params.metricNames).toBeUndefined();
    });

    it('appends source filter when source is provided', async () => {
      mocks.jsonMock.mockResolvedValue([]);

      await service.queryMetrics(ORG_ID, INSTANCE_ID, [], from, to, '1m', 'cloudwatch');

      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('source = {source:String}');
      expect(call.query_params.source).toBe('cloudwatch');
    });

    it('omits source filter when source is undefined', async () => {
      mocks.jsonMock.mockResolvedValue([]);

      await service.queryMetrics(ORG_ID, INSTANCE_ID, [], from, to, '1m');

      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).not.toContain('source = {source:String}');
      expect(call.query_params.source).toBeUndefined();
    });

    it('passes ISO-string bounds and orders by timestamp', async () => {
      mocks.jsonMock.mockResolvedValue([]);

      await service.queryMetrics(ORG_ID, INSTANCE_ID, [], from, to, '1m');

      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query_params.start).toBe(from.toISOString());
      expect(call.query_params.end).toBe(to.toISOString());
      expect(call.query).toContain('ORDER BY timestamp');
    });

    it('returns parsed rows verbatim', async () => {
      const rows = [{ timestamp: '2026-01-01', metric_name: 'CPU', value: 12.5 }];
      mocks.jsonMock.mockResolvedValue(rows);

      const result = await service.queryMetrics(ORG_ID, INSTANCE_ID, ['CPU'], from, to, '1m');

      expect(result).toEqual(rows);
    });
  });

  // ---------------------------------------------------------------------
  // queryTopQueries — count + paginated data
  // ---------------------------------------------------------------------

  describe('queryTopQueries', () => {
    it('runs count then grouped data query, returns items + numeric total', async () => {
      const countRow = [{ total: '7' }];
      const dataRows = [{ query_digest: 'SELECT 1', total_latency_ms: '500' }];
      mocks.jsonMock
        .mockResolvedValueOnce(countRow)
        .mockResolvedValueOnce(dataRows);

      const result = await service.queryTopQueries(ORG_ID, INSTANCE_ID, from, to, 2, 5);

      expect(mocks.queryMock).toHaveBeenCalledTimes(2);

      const countCall = mocks.queryMock.mock.calls[0][0];
      expect(countCall.query).toContain('count(DISTINCT query_digest) as total');
      expect(countCall.query_params).toEqual(expect.objectContaining({
        orgId: ORG_ID, instanceId: INSTANCE_ID,
        start: from.toISOString(), end: to.toISOString(),
      }));

      const dataCall = mocks.queryMock.mock.calls[1][0];
      expect(dataCall.query).toContain('GROUP BY query_digest');
      expect(dataCall.query).toContain('ORDER BY total_latency_ms DESC');
      expect(dataCall.query_params.offset).toBe(5);
      expect(dataCall.query_params.limit).toBe(5);

      expect(result.total).toBe(7);
      expect(result.items).toEqual(dataRows);
    });

    it('coerces string total from ClickHouse to number', async () => {
      mocks.jsonMock.mockResolvedValueOnce([{ total: '0' }]).mockResolvedValueOnce([]);

      const result = await service.queryTopQueries(ORG_ID, INSTANCE_ID, from, to);

      expect(result.total).toBe(0);
      expect(typeof result.total).toBe('number');
    });

    it('uses default page=1 and limit=20 when not provided', async () => {
      mocks.jsonMock.mockResolvedValueOnce([{ total: '0' }]).mockResolvedValueOnce([]);

      await service.queryTopQueries(ORG_ID, INSTANCE_ID, from, to);

      const dataCall = mocks.queryMock.mock.calls[1][0];
      expect(dataCall.query_params.offset).toBe(0);
      expect(dataCall.query_params.limit).toBe(20);
    });
  });

  // ---------------------------------------------------------------------
  // queryEvents — category filter + pagination
  // ---------------------------------------------------------------------

  describe('queryEvents', () => {
    it('runs count + data queries without category filter when omitted', async () => {
      mocks.jsonMock.mockResolvedValueOnce([{ total: '3' }]).mockResolvedValueOnce([{ event_type: 'failover' }]);

      const result = await service.queryEvents(ORG_ID, INSTANCE_ID, from, to);

      const countCall = mocks.queryMock.mock.calls[0][0];
      expect(countCall.query).not.toContain('event_category = {category:String}');
      expect(result.total).toBe(3);
      expect(result.items).toHaveLength(1);
    });

    it('appends category filter when provided', async () => {
      mocks.jsonMock.mockResolvedValueOnce([{ total: '1' }]).mockResolvedValueOnce([]);

      await service.queryEvents(ORG_ID, INSTANCE_ID, from, to, 'maintenance', 3, 15);

      const countCall = mocks.queryMock.mock.calls[0][0];
      const dataCall = mocks.queryMock.mock.calls[1][0];
      expect(countCall.query).toContain('event_category = {category:String}');
      expect(countCall.query_params.category).toBe('maintenance');
      expect(dataCall.query_params.offset).toBe(30);
      expect(dataCall.query_params.limit).toBe(15);
    });

    it('uses default page=1 limit=20 when not provided', async () => {
      mocks.jsonMock.mockResolvedValueOnce([{ total: '0' }]).mockResolvedValueOnce([]);

      await service.queryEvents(ORG_ID, INSTANCE_ID, from, to, undefined);

      const dataCall = mocks.queryMock.mock.calls[1][0];
      expect(dataCall.query_params.offset).toBe(0);
      expect(dataCall.query_params.limit).toBe(20);
    });

    it('orders data by timestamp DESC', async () => {
      mocks.jsonMock.mockResolvedValueOnce([{ total: '0' }]).mockResolvedValueOnce([]);

      await service.queryEvents(ORG_ID, INSTANCE_ID, from, to);

      const dataCall = mocks.queryMock.mock.calls[1][0];
      expect(dataCall.query).toContain('ORDER BY timestamp DESC');
    });
  });

  // ---------------------------------------------------------------------
  // queryPiMetrics — dimensionGroup filter
  // ---------------------------------------------------------------------

  describe('queryPiMetrics', () => {
    it('queries all dimensions when dimensionGroup omitted', async () => {
      mocks.jsonMock.mockResolvedValue([{ dimension_group: 'db.load' }]);

      const result = await service.queryPiMetrics(ORG_ID, INSTANCE_ID, from, to);

      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('db_rds_mysql_pi_metrics');
      expect(call.query).not.toContain('dimension_group = {dimensionGroup:String}');
      expect(call.query).toContain('ORDER BY timestamp');
      expect(call.query_params).toEqual(expect.objectContaining({
        orgId: ORG_ID, instanceId: INSTANCE_ID,
        start: from.toISOString(), end: to.toISOString(),
      }));
      expect(result).toHaveLength(1);
    });

    it('appends dimensionGroup filter when provided', async () => {
      mocks.jsonMock.mockResolvedValue([]);

      await service.queryPiMetrics(ORG_ID, INSTANCE_ID, from, to, 'db.locks');

      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('dimension_group = {dimensionGroup:String}');
      expect(call.query_params.dimensionGroup).toBe('db.locks');
    });

    it('returns parsed rows directly', async () => {
      const rows = [{ dimension_group: 'db.load', timestamp: '2026-01-01', value: 1.2 }];
      mocks.jsonMock.mockResolvedValue(rows);

      const result = await service.queryPiMetrics(ORG_ID, INSTANCE_ID, from, to);

      expect(result).toEqual(rows);
    });
  });
});

/**
 * AuroraClickHouseService — Unit Tests
 *
 * Covers all six public methods:
 *  - insertMetrics / insertQueries / insertEvents: empty-array early return,
 *    correct qualifyTable delegation, error propagation with logger.error
 *  - queryMetrics: 1m/1h/1d MV routing, instance filter, row mapping
 *  - queryTopSQL: instance filter, row mapping (snake -> camel)
 *  - queryWaitEvents: row mapping and Number/toFixed coercion
 *  - queryEvents: count + paginated data, cluster/eventType filter branching,
 *    defaults, row mapping
 *
 * ClickHouse client is mocked so no network/DB is required.
 */
import { AuroraClickHouseService } from '../db-aws-rds-aurora/infrastructure/services/AuroraClickHouse.service';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';
const CLUSTER = 'aurora-prod-1';

function makeChMock() {
  const jsonMock = jest.fn();
  const queryMock = jest.fn().mockResolvedValue({ json: jsonMock });
  const insertMock = jest.fn().mockResolvedValue(undefined);
  const client = { query: queryMock, insert: insertMock };
  const ch: any = {
    getClient: jest.fn().mockReturnValue(client),
    qualifyTable: jest.fn((t: string) => `telemetryflow_db.${t}`),
  };
  return { ch, client, queryMock, insertMock, jsonMock };
}

const from = new Date('2026-01-01T00:00:00.000Z');
const to = new Date('2026-01-01T06:00:00.000Z');

describe('AuroraClickHouseService', () => {
  let service: AuroraClickHouseService;
  let mocks: ReturnType<typeof makeChMock>;

  beforeEach(() => {
    mocks = makeChMock();
    service = new AuroraClickHouseService(mocks.ch);
  });

  afterEach(() => jest.restoreAllMocks());

  // ---------------------------------------------------------------------
  // qualifyTable
  // ---------------------------------------------------------------------

  describe('qualifyTable delegation', () => {
    it('routes table names through ClickHouseService.qualifyTable', async () => {
      await service.insertMetrics([{
        timestamp: '2026-01-01T00:00:00.000Z',
        organization_id: ORG_ID,
        workspace_id: 'w',
        cluster_identifier: CLUSTER,
        instance_identifier: 'writer-1',
        metric_name: 'CPUUtilization',
        metric_category: 'os',
        value: 12.3,
        unit: 'Percent',
        dimensions: {},
      }]);

      expect(mocks.ch.qualifyTable).toHaveBeenCalledWith('db_aurora_metrics');
      expect(mocks.insertMock).toHaveBeenCalledWith(
        expect.objectContaining({ table: 'telemetryflow_db.db_aurora_metrics' }),
      );
    });
  });

  // ---------------------------------------------------------------------
  // Inserts
  // ---------------------------------------------------------------------

  describe('insertMetrics', () => {
    it('is a no-op when records is empty', async () => {
      await service.insertMetrics([]);
      expect(mocks.insertMock).not.toHaveBeenCalled();
    });

    it('inserts with JSONEachRow format', async () => {
      await service.insertMetrics([{
        timestamp: '2026-01-01T00:00:00.000Z',
        organization_id: ORG_ID,
        workspace_id: 'w',
        cluster_identifier: CLUSTER,
        instance_identifier: 'writer-1',
        metric_name: 'CPU',
        metric_category: 'os',
        value: 50,
        unit: 'Percent',
        dimensions: {},
      }]);
      expect(mocks.insertMock).toHaveBeenCalledWith(expect.objectContaining({ format: 'JSONEachRow' }));
    });

    it('logs and rethrows errors', async () => {
      mocks.insertMock.mockRejectedValue(new Error('CH down'));
      const errorSpy = jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);

      await expect(service.insertMetrics([{
        timestamp: '', organization_id: ORG_ID, workspace_id: 'w',
        cluster_identifier: CLUSTER, instance_identifier: 'i', metric_name: 'x',
        metric_category: 'os', value: 1, unit: 'Count', dimensions: {},
      }])).rejects.toThrow('CH down');

      expect(errorSpy).toHaveBeenCalled();
    });
  });

  describe('insertQueries', () => {
    it('is a no-op when records is empty', async () => {
      await service.insertQueries([]);
      expect(mocks.insertMock).not.toHaveBeenCalled();
    });

    it('inserts into db_aurora_queries table', async () => {
      const rec: any = {
        timestamp: '2026-01-01T00:00:00.000Z',
        organization_id: ORG_ID, workspace_id: 'w',
        cluster_identifier: CLUSTER, instance_identifier: 'writer-1',
        sql_digest: 'd1', sql_text: 'SELECT 1', sql_tokenized: 'SELECT ?',
        wait_event: 'lock', wait_event_type: 'Lock',
        load_aas: 0.5, calls_per_second: 1, avg_latency_ms: 2,
        rows_examined: 10, rows_sent: 1, db_user: 'u', client_host: 'h',
      };
      await service.insertQueries([rec]);

      expect(mocks.ch.qualifyTable).toHaveBeenCalledWith('db_aurora_queries');
      expect(mocks.insertMock).toHaveBeenCalledWith(expect.objectContaining({
        table: 'telemetryflow_db.db_aurora_queries',
      }));
    });

    it('propagates errors', async () => {
      mocks.insertMock.mockRejectedValue(new Error('timeout'));
      jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);

      await expect(service.insertQueries([{} as any])).rejects.toThrow('timeout');
    });
  });

  describe('insertEvents', () => {
    it('is a no-op when records is empty', async () => {
      await service.insertEvents([]);
      expect(mocks.insertMock).not.toHaveBeenCalled();
    });

    it('inserts into db_aurora_events table', async () => {
      await service.insertEvents([{
        timestamp: '2026-01-01T00:00:00.000Z',
        organization_id: ORG_ID,
        cluster_identifier: CLUSTER,
        event_type: 'failover',
        event_data: '{}',
        severity: 'warning',
      }]);
      expect(mocks.ch.qualifyTable).toHaveBeenCalledWith('db_aurora_events');
    });

    it('propagates errors', async () => {
      mocks.insertMock.mockRejectedValue(new Error('rate-limited'));
      jest.spyOn(service['logger'], 'error').mockImplementation(() => undefined);
      await expect(service.insertEvents([{} as any])).rejects.toThrow('rate-limited');
    });
  });

  // ---------------------------------------------------------------------
  // queryMetrics — MV routing + row mapping
  // ---------------------------------------------------------------------

  describe('queryMetrics', () => {
    it('routes to db_aurora_metrics_1m table for 1m interval', async () => {
      mocks.jsonMock.mockResolvedValue([]);
      await service.queryMetrics({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER,
        metricNames: ['CPUUtilization'], from, to, interval: '1m',
      });
      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('db_aurora_metrics_1m');
      expect(call.query).toContain('timestamp_1m');
    });

    it('routes to db_aurora_metrics_1h table for 1h interval', async () => {
      mocks.jsonMock.mockResolvedValue([]);
      await service.queryMetrics({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER,
        metricNames: ['CPUUtilization'], from, to, interval: '1h',
      });
      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('db_aurora_metrics_1h');
      expect(call.query).toContain('timestamp_1h');
    });

    it('routes to db_aurora_metrics_1d table for 1d interval', async () => {
      mocks.jsonMock.mockResolvedValue([]);
      await service.queryMetrics({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER,
        metricNames: ['CPUUtilization'], from, to, interval: '1d',
      });
      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('db_aurora_metrics_1d');
      expect(call.query).toContain('timestamp_1d');
    });

    it('applies instanceIdentifier filter when provided', async () => {
      mocks.jsonMock.mockResolvedValue([]);
      await service.queryMetrics({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER, instanceIdentifier: 'writer-1',
        metricNames: ['CPU'], from, to, interval: '1m',
      });
      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('instance_identifier = {instanceIdentifier:String}');
      expect(call.query_params.instanceIdentifier).toBe('writer-1');
    });

    it('omits instanceIdentifier filter when absent', async () => {
      mocks.jsonMock.mockResolvedValue([]);
      await service.queryMetrics({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER,
        metricNames: ['CPU'], from, to, interval: '1m',
      });
      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).not.toContain('instance_identifier = {instanceIdentifier:String}');
      expect(call.query_params.instanceIdentifier).toBeUndefined();
    });

    it('maps snake_case rows to camelCase AuroraMetricDataPoint shape', async () => {
      mocks.jsonMock.mockResolvedValue([{
        timestamp: '2026-01-01 00:00:00.000',
        cluster_identifier: CLUSTER,
        instance_identifier: 'writer-1',
        metric_name: 'CPUUtilization',
        avg_value: 12.5,
        min_value: 1,
        max_value: 80,
        count: 60,
      }]);

      const result = await service.queryMetrics({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER,
        metricNames: ['CPUUtilization'], from, to, interval: '1m',
      });

      expect(result).toEqual([{
        timestamp: '2026-01-01 00:00:00.000',
        clusterIdentifier: CLUSTER,
        instanceIdentifier: 'writer-1',
        metricName: 'CPUUtilization',
        avgValue: 12.5,
        minValue: 1,
        maxValue: 80,
        count: 60,
      }]);
    });

    it('coerces missing instance_identifier to empty string', async () => {
      mocks.jsonMock.mockResolvedValue([{
        timestamp: 't', cluster_identifier: CLUSTER,
        metric_name: 'CPU',
        avg_value: 1, min_value: 1, max_value: 1, count: 1,
      }]);
      const result = await service.queryMetrics({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER,
        metricNames: ['CPU'], from, to, interval: '1m',
      });
      expect(result[0].instanceIdentifier).toBe('');
    });
  });

  // ---------------------------------------------------------------------
  // queryTopSQL
  // ---------------------------------------------------------------------

  describe('queryTopSQL', () => {
    it('queries raw db_aurora_queries with default limit 25', async () => {
      mocks.jsonMock.mockResolvedValue([]);
      await service.queryTopSQL({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER, from, to,
      });
      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('telemetryflow_db.db_aurora_queries');
      expect(call.query).toContain('ORDER BY load_aas DESC');
      expect(call.query_params.limit).toBe(25);
    });

    it('honors explicit limit', async () => {
      mocks.jsonMock.mockResolvedValue([]);
      await service.queryTopSQL({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER, from, to, limit: 10,
      });
      expect(mocks.queryMock.mock.calls[0][0].query_params.limit).toBe(10);
    });

    it('applies instanceIdentifier filter when provided', async () => {
      mocks.jsonMock.mockResolvedValue([]);
      await service.queryTopSQL({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER, instanceIdentifier: 'reader-1',
        from, to,
      });
      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('instance_identifier = {instanceIdentifier:String}');
      expect(call.query_params.instanceIdentifier).toBe('reader-1');
    });

    it('maps rows to AuroraQueryRecord camelCase shape', async () => {
      mocks.jsonMock.mockResolvedValue([{
        timestamp: '2026-01-01',
        cluster_identifier: CLUSTER,
        instance_identifier: 'writer-1',
        sql_digest: 'd1',
        sql_text: 'SELECT 1',
        wait_event: 'lock',
        wait_event_type: 'Lock',
        load_aas: 0.8,
        calls_per_second: 2,
        avg_latency_ms: 5,
        rows_examined: 100,
        rows_sent: 10,
        db_user: 'app',
      }]);

      const result = await service.queryTopSQL({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER, from, to,
      });

      expect(result[0]).toEqual({
        timestamp: '2026-01-01',
        clusterIdentifier: CLUSTER,
        instanceIdentifier: 'writer-1',
        sqlDigest: 'd1',
        sqlText: 'SELECT 1',
        waitEvent: 'lock',
        waitEventType: 'Lock',
        loadAas: 0.8,
        callsPerSecond: 2,
        avgLatencyMs: 5,
        rowsExamined: 100,
        rowsSent: 10,
        dbUser: 'app',
      });
    });
  });

  // ---------------------------------------------------------------------
  // queryWaitEvents
  // ---------------------------------------------------------------------

  describe('queryWaitEvents', () => {
    it('groups by wait_event and wait_event_type', async () => {
      mocks.jsonMock.mockResolvedValue([]);
      await service.queryWaitEvents({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER, from, to,
      });
      const call = mocks.queryMock.mock.calls[0][0];
      expect(call.query).toContain('GROUP BY wait_event, wait_event_type');
      expect(call.query).toContain('ORDER BY total_load DESC');
      expect(call.query).toContain('LIMIT 50');
    });

    it('rounds pct to 2 decimal places', async () => {
      mocks.jsonMock.mockResolvedValue([{
        wait_event: 'lock', wait_event_type: 'Lock',
        total_load: 12.345, pct: '87.6543',
      }]);
      const result = await service.queryWaitEvents({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER, from, to,
      });
      expect(result[0].pct).toBe(87.65);
      expect(result[0].totalLoad).toBe(12.345);
    });
  });

  // ---------------------------------------------------------------------
  // queryEvents — count + paginated data
  // ---------------------------------------------------------------------

  describe('queryEvents', () => {
    it('runs count then data query with no filters', async () => {
      mocks.jsonMock
        .mockResolvedValueOnce([{ total: '2' }])
        .mockResolvedValueOnce([{
          timestamp: '2026-01-01', cluster_identifier: CLUSTER,
          event_type: 'failover', event_data: '{}', severity: 'warning',
        }]);

      const result = await service.queryEvents({
        organizationId: ORG_ID, from, to,
      });

      expect(mocks.queryMock).toHaveBeenCalledTimes(2);
      const countCall = mocks.queryMock.mock.calls[0][0];
      const dataCall = mocks.queryMock.mock.calls[1][0];

      expect(countCall.query).toContain('count() AS total');
      expect(countCall.query).not.toContain('cluster_identifier = {clusterIdentifier:String}');
      expect(countCall.query).not.toContain('event_type = {eventType:String}');

      expect(dataCall.query).toContain('ORDER BY timestamp DESC');

      expect(result.total).toBe(2);
      expect(result.events).toHaveLength(1);
      expect(result.events[0].eventType).toBe('failover');
    });

    it('applies clusterIdentifier and eventType filters', async () => {
      mocks.jsonMock.mockResolvedValueOnce([{ total: '0' }]).mockResolvedValueOnce([]);

      await service.queryEvents({
        organizationId: ORG_ID, clusterIdentifier: CLUSTER,
        eventType: 'failover', from, to,
      });

      const countCall = mocks.queryMock.mock.calls[0][0];
      expect(countCall.query).toContain('cluster_identifier = {clusterIdentifier:String}');
      expect(countCall.query).toContain('event_type = {eventType:String}');
      expect(countCall.query_params.clusterIdentifier).toBe(CLUSTER);
      expect(countCall.query_params.eventType).toBe('failover');
    });

    it('uses default page=1 and limit=20', async () => {
      mocks.jsonMock.mockResolvedValueOnce([{ total: '0' }]).mockResolvedValueOnce([]);

      await service.queryEvents({ organizationId: ORG_ID, from, to });

      const dataCall = mocks.queryMock.mock.calls[1][0];
      expect(dataCall.query_params.limit).toBe(20);
      expect(dataCall.query_params.offset).toBe(0);
    });

    it('computes offset from page and limit', async () => {
      mocks.jsonMock.mockResolvedValueOnce([{ total: '0' }]).mockResolvedValueOnce([]);

      await service.queryEvents({ organizationId: ORG_ID, from, to, page: 3, limit: 10 });

      const dataCall = mocks.queryMock.mock.calls[1][0];
      expect(dataCall.query_params.limit).toBe(10);
      expect(dataCall.query_params.offset).toBe(20);
    });

    it('returns total=0 when count returns empty rows', async () => {
      mocks.jsonMock.mockResolvedValueOnce([]).mockResolvedValueOnce([]);

      const result = await service.queryEvents({ organizationId: ORG_ID, from, to });

      expect(result.total).toBe(0);
      expect(result.events).toEqual([]);
    });
  });
});

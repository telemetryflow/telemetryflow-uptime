/**
 * Unit tests for MetricsV2Controller
 *
 * Covers: GET /v2/metrics/graph, /v2/metrics/table, /v2/metrics/stats,
 *         /v2/metrics/names, /v2/metrics/labels, /v2/metrics/services,
 *         POST /v2/metrics/query (instant + range), guard wiring
 * All service dependencies are mocked — no real DB or HTTP server.
 */

import { GUARDS_METADATA } from '@nestjs/common/constants';
import { MetricsV2Controller } from '../metrics/presentation/controllers/MetricsV2.controller';
import { IngestionAuthGuard } from '@/modules/api-keys/guards/IngestionAuth.guard';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function makeReq(orgId: string = 'org-ctrl-001', extraHeaders: Record<string, string> = {}) {
  return {
    apiKey: { organizationId: orgId },
    headers: extraHeaders,
  } as any;
}

function getClassGuards(target: Function): Function[] {
  return Reflect.getMetadata(GUARDS_METADATA, target) ?? [];
}

// ─── Mock services ────────────────────────────────────────────────────────────

function buildMocks() {
  const mockClickhouse = {
    qualifyTable: jest.fn((t: string) => `telemetryflow_db.${t}`),
    getClient: jest.fn().mockReturnValue({
      query: jest.fn().mockResolvedValue({ json: jest.fn().mockResolvedValue([]) }),
    }),
  };

  const mockTelemetryStats = {
    getMetricStats: jest.fn().mockResolvedValue({ series: [] }),
    getMetricNames: jest.fn().mockResolvedValue(['cpu_usage', 'memory_usage']),
    getMetricLabels: jest.fn().mockResolvedValue({ env: ['prod', 'staging'] }),
    getServiceNames: jest.fn().mockResolvedValue(['api-gateway', 'auth-service']),
    getMetricMetadata: jest.fn().mockResolvedValue([]),
    findMetricTables: jest.fn().mockResolvedValue([]),
  };

  const mockTelemetryTable = {
    queryMetricsTable: jest.fn().mockResolvedValue({ rows: [], total: 0 }),
  };

  const mockTelemetryGraph = {
    queryMetricsSeries: jest.fn().mockResolvedValue({ series: [] }),
    queryMetricsPercentiles: jest.fn().mockResolvedValue({ series: [] }),
  };

  return { mockClickhouse, mockTelemetryStats, mockTelemetryTable, mockTelemetryGraph };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('MetricsV2Controller', () => {
  let controller: MetricsV2Controller;
  let mocks: ReturnType<typeof buildMocks>;

  beforeEach(() => {
    jest.clearAllMocks();
    mocks = buildMocks();
    controller = new MetricsV2Controller(
      mocks.mockClickhouse as any,
      mocks.mockTelemetryStats as any,
      mocks.mockTelemetryTable as any,
      mocks.mockTelemetryGraph as any,
    );
  });

  // ── Guard wiring ──────────────────────────────────────────────────────────

  describe('guard wiring', () => {
    it('should have IngestionAuthGuard applied at class level', () => {
      const guards = getClassGuards(MetricsV2Controller);
      expect(guards).toContain(IngestionAuthGuard);
    });
  });

  // ── organizationId resolution ─────────────────────────────────────────────

  describe('organizationId resolution', () => {
    it('should resolve organizationId from req.apiKey not from request headers', async () => {
      // Arrange
      const req = makeReq('org-from-key', { 'x-organization-id': 'org-from-header-DO-NOT-USE' });

      // Act
      await controller.getGraph(req);

      // Assert
      const callArg = mocks.mockTelemetryGraph.queryMetricsSeries.mock.calls[0][0];
      expect(callArg.organizationId).toBe('org-from-key');
      expect(callArg.organizationId).not.toBe('org-from-header-DO-NOT-USE');
    });

    it('should pass organizationId correctly to all downstream services', async () => {
      // Arrange
      const req = makeReq('org-123');

      // Act
      await controller.getGraph(req);

      // Assert
      expect(mocks.mockTelemetryGraph.queryMetricsSeries).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: 'org-123' }),
      );
    });
  });

  // ── GET /v2/metrics/graph ─────────────────────────────────────────────────

  describe('GET /v2/metrics/graph', () => {
    it('should return status success with series data', async () => {
      // Arrange
      mocks.mockTelemetryGraph.queryMetricsSeries.mockResolvedValue([
        { metric: 'cpu_usage', labels: {}, values: [{ timestamp: 1000, value: 42 }] },
      ]);
      const req = makeReq();

      // Act
      const result = await controller.getGraph(req);

      // Assert
      expect(result).toMatchObject({ status: 'success' });
    });

    it('should forward from/to/step/metricName/serviceName query params to the graph service', async () => {
      // Arrange
      const req = makeReq();

      // Act
      await controller.getGraph(req, '1000', '2000', 60, 'cpu_usage', 'api-gateway');

      // Assert
      expect(mocks.mockTelemetryGraph.queryMetricsSeries).toHaveBeenCalledWith(
        expect.objectContaining({
          startMs: 1000,
          endMs: 2000,
          stepSeconds: 60,
          metricName: 'cpu_usage',
          serviceName: 'api-gateway',
        }),
      );
    });

    it('should pass timezone param to the graph service when provided', async () => {
      // Arrange
      const req = makeReq();

      // Act
      await controller.getGraph(req, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, 'Asia/Jakarta');

      // Assert
      expect(mocks.mockTelemetryGraph.queryMetricsSeries).toHaveBeenCalledWith(
        expect.objectContaining({ timezone: 'Asia/Jakarta' }),
      );
    });
  });

  // ── GET /v2/metrics/graph/percentiles ─────────────────────────────────────

  describe('GET /v2/metrics/graph/percentiles', () => {
    it('should return status success with percentile series data', async () => {
      // Arrange
      mocks.mockTelemetryGraph.queryMetricsPercentiles.mockResolvedValue([]);
      const req = makeReq();

      // Act
      const result = await controller.getGraphPercentiles(req);

      // Assert
      expect(result).toMatchObject({ status: 'success' });
    });

    it('should forward from/to/step to percentiles service', async () => {
      // Arrange
      const req = makeReq();

      // Act
      await controller.getGraphPercentiles(req, '5000', '10000', 30, 'latency_ms');

      // Assert
      expect(mocks.mockTelemetryGraph.queryMetricsPercentiles).toHaveBeenCalledWith(
        expect.objectContaining({ startMs: 5000, endMs: 10000, stepSeconds: 30 }),
      );
    });
  });

  // ── GET /v2/metrics/table ─────────────────────────────────────────────────

  describe('GET /v2/metrics/table', () => {
    it('should return status success with table rows', async () => {
      // Arrange
      mocks.mockTelemetryTable.queryMetricsTable.mockResolvedValue({ rows: [{ metric_name: 'cpu_usage' }], total: 1 });
      const req = makeReq();

      // Act
      const result = await controller.getTable(req);

      // Assert
      expect(result).toMatchObject({ status: 'success' });
    });

    it('should forward page and pageSize to the table service', async () => {
      // Arrange
      const req = makeReq();

      // Act
      await controller.getTable(req, 2, 25, undefined, undefined, undefined, undefined, 'cpu_usage');

      // Assert
      expect(mocks.mockTelemetryTable.queryMetricsTable).toHaveBeenCalledWith(
        expect.objectContaining({ page: 2, pageSize: 25, metricName: 'cpu_usage' }),
      );
    });
  });

  // ── GET /v2/metrics/stats ─────────────────────────────────────────────────

  describe('GET /v2/metrics/stats', () => {
    it('should return status success with metric statistics', async () => {
      // Arrange
      const req = makeReq();

      // Act
      const result = await controller.getStats(req);

      // Assert
      expect(result).toMatchObject({ status: 'success' });
      expect(mocks.mockTelemetryStats.getMetricStats).toHaveBeenCalledWith(
        'org-ctrl-001',
        undefined,
        undefined,
      );
    });

    it('should convert from/to string params to numbers when provided', async () => {
      // Arrange
      const req = makeReq();

      // Act
      await controller.getStats(req, '1704067200000', '1704070800000');

      // Assert
      expect(mocks.mockTelemetryStats.getMetricStats).toHaveBeenCalledWith(
        'org-ctrl-001',
        1704067200000,
        1704070800000,
      );
    });
  });

  // ── GET /v2/metrics (metric names list) ───────────────────────────────────

  describe('GET /v2/metrics', () => {
    it('should return metric names with status success', async () => {
      // Arrange
      const req = makeReq();

      // Act
      const result = await controller.getMetricNames(req);

      // Assert
      expect(result).toMatchObject({ status: 'success', data: ['cpu_usage', 'memory_usage'] });
    });
  });

  // ── GET /v2/metrics/names ─────────────────────────────────────────────────

  describe('GET /v2/metrics/names', () => {
    it('should return all metric names for the organization', async () => {
      // Arrange
      const req = makeReq();

      // Act
      const result = await controller.getNames(req);

      // Assert
      expect(result).toMatchObject({ status: 'success' });
      expect(mocks.mockTelemetryStats.getMetricNames).toHaveBeenCalledWith('org-ctrl-001');
    });
  });

  // ── GET /v2/metrics/labels ────────────────────────────────────────────────

  describe('GET /v2/metrics/labels', () => {
    it('should return label values for the given metric', async () => {
      // Arrange
      const req = makeReq();

      // Act
      const result = await controller.getLabels(req, 'cpu_usage');

      // Assert
      expect(result).toMatchObject({ status: 'success' });
      expect(mocks.mockTelemetryStats.getMetricLabels).toHaveBeenCalledWith('org-ctrl-001', 'cpu_usage');
    });
  });

  // ── GET /v2/metrics/services ──────────────────────────────────────────────

  describe('GET /v2/metrics/services', () => {
    it('should return service names with status success', async () => {
      // Arrange
      const req = makeReq();

      // Act
      const result = await controller.getServices(req);

      // Assert
      expect(result).toMatchObject({ status: 'success', data: ['api-gateway', 'auth-service'] });
    });
  });

  // ── POST /v2/metrics/query (instant) ─────────────────────────────────────

  describe('POST /v2/metrics/query — instant mode', () => {
    it('should return status success with instant series when instant flag is true', async () => {
      // Arrange
      const req = makeReq();
      const client = mocks.mockClickhouse.getClient();
      (client.query as jest.Mock).mockResolvedValue({
        json: jest.fn().mockResolvedValue([
          { metric_name: 'cpu_usage', metric_attributes: {}, value: 0.75, timestamp: '2026-01-01 00:00:00' },
        ]),
      });

      // Act
      const result = await controller.queryMetrics(req, {
        query: 'cpu_usage',
        instant: true,
        start: 1000000,
        end: 2000000,
      });

      // Assert
      expect(result).toMatchObject({ status: 'success' });
      expect(Array.isArray(result.data)).toBe(true);
    });

    it('should return status error and empty data array when ClickHouse throws on instant query', async () => {
      // Arrange
      const req = makeReq();
      const client = mocks.mockClickhouse.getClient();
      (client.query as jest.Mock).mockRejectedValue(new Error('connection refused'));

      // Act
      const result = await controller.queryMetrics(req, {
        query: 'cpu_usage',
        instant: true,
        start: 1000000,
        end: 2000000,
      });

      // Assert
      expect(result.status).toBe('error');
      expect(result.data).toEqual([]);
    });
  });

  // ── POST /v2/metrics/query (range) ───────────────────────────────────────

  describe('POST /v2/metrics/query — range mode', () => {
    it('should return status success with time series array', async () => {
      // Arrange
      const req = makeReq();
      const client = mocks.mockClickhouse.getClient();
      (client.query as jest.Mock).mockResolvedValue({
        json: jest.fn().mockResolvedValue([
          { ts: '2026-01-01 00:01:00', metric_name: 'cpu_usage', metric_attributes: {}, value: 0.4 },
        ]),
      });

      // Act
      const result = await controller.queryMetrics(req, {
        query: 'cpu_usage',
        start: 1704067200000,
        end: 1704070800000,
        step: 60,
      });

      // Assert
      expect(result).toMatchObject({ status: 'success' });
      expect(Array.isArray(result.data)).toBe(true);
    });

    it('should return status error and empty data array when ClickHouse throws on range query', async () => {
      // Arrange
      const req = makeReq();
      const client = mocks.mockClickhouse.getClient();
      (client.query as jest.Mock).mockRejectedValue(new Error('read timeout'));

      // Act
      const result = await controller.queryMetrics(req, {
        query: 'cpu_usage',
        start: 1704067200000,
        end: 1704070800000,
      });

      // Assert
      expect(result.status).toBe('error');
      expect(result.data).toEqual([]);
    });

    it('should group rows by metric_name and metric_attributes into distinct series', async () => {
      // Arrange
      const req = makeReq();
      const client = mocks.mockClickhouse.getClient();
      (client.query as jest.Mock).mockResolvedValue({
        json: jest.fn().mockResolvedValue([
          { ts: '2026-01-01 00:01:00', metric_name: 'cpu_usage', metric_attributes: { host: 'node-1' }, value: 0.3 },
          { ts: '2026-01-01 00:01:00', metric_name: 'cpu_usage', metric_attributes: { host: 'node-2' }, value: 0.5 },
        ]),
      });

      // Act
      const result = await controller.queryMetrics(req, {
        query: 'cpu_usage',
        start: 1704067200000,
        end: 1704070800000,
      });

      // Assert — two distinct series, one per host label
      expect(result.data).toHaveLength(2);
    });
  });
});

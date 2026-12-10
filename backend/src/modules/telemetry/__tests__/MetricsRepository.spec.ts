/**
 * Unit tests for MetricsClickHouseRepository
 *
 * Covers: query(), ingest(), getMetricNames(), getLabels(), getServiceNames()
 * All ClickHouse client interactions are mocked — no real DB connection.
 */

import { MetricsClickHouseRepository } from '../metrics/infrastructure/persistence/MetricsClickHouseRepository';
import { MetricDataPoint, MetricQueryFilter } from '../metrics/domain/repositories/IMetricsRepository';

// ─── Cache mock ───────────────────────────────────────────────────────────────
// The factory must be self-contained — it runs before const declarations are live.

jest.mock('@/shared/cache/MetricsCache', () => {
  const cacheInstance = {
    get: jest.fn().mockReturnValue(undefined),
    set: jest.fn(),
    clear: jest.fn(),
  };
  return {
    MetricsCache: {
      buildKey: jest.fn(() => 'mock-cache-key'),
    },
    getModuleCache: jest.fn().mockReturnValue(cacheInstance),
  };
});

// ─── ClickHouse mock factory ─────────────────────────────────────────────────

function buildMockResult(rows: unknown[] = []) {
  return { json: jest.fn().mockResolvedValue(rows) };
}

function buildMockClient() {
  return {
    query: jest.fn().mockResolvedValue(buildMockResult([])),
    insert: jest.fn().mockResolvedValue(undefined),
  };
}

function buildMockClickhouse(client: ReturnType<typeof buildMockClient>) {
  return {
    getClient: jest.fn().mockReturnValue(client),
    qualifyTable: jest.fn((table: string) => `telemetryflow_db.${table}`),
    getDatabase: jest.fn().mockReturnValue('telemetryflow_db'),
    insertMetrics: jest.fn().mockResolvedValue(undefined),
    insertLogs: jest.fn().mockResolvedValue(undefined),
    insertTraces: jest.fn().mockResolvedValue(undefined),
  };
}

// ─── Fixtures ────────────────────────────────────────────────────────────────

const ORG_ID = 'org-test-001';

function makeDataPoint(overrides: Partial<MetricDataPoint> = {}): MetricDataPoint {
  return {
    timestamp: new Date('2026-01-01T00:00:00.000Z'),
    metricName: 'http_requests_total',
    value: 42,
    labels: { method: 'GET', status: '200' },
    serviceName: 'api-gateway',
    organizationId: ORG_ID,
    ...overrides,
  };
}

function makeFilter(overrides: Partial<MetricQueryFilter> = {}): MetricQueryFilter {
  return {
    organizationId: ORG_ID,
    from: new Date('2026-01-01T00:00:00.000Z'),
    to: new Date('2026-01-01T01:00:00.000Z'),
    ...overrides,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('MetricsClickHouseRepository', () => {
  let client: ReturnType<typeof buildMockClient>;
  let clickhouse: ReturnType<typeof buildMockClickhouse>;
  let repo: MetricsClickHouseRepository;
  let mockCache: { get: jest.Mock; set: jest.Mock; clear: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();
    // Retrieve the shared cache instance created inside the jest.mock factory
    const cacheModule = jest.requireMock('@/shared/cache/MetricsCache');
    mockCache = cacheModule.getModuleCache();
    // Default: cache miss
    mockCache.get.mockReturnValue(undefined);

    // system.columns discovery: one base table discovered
    client = buildMockClient();
    client.query.mockResolvedValue(buildMockResult([{ table: 'metrics' }]));
    clickhouse = buildMockClickhouse(client);
    repo = new MetricsClickHouseRepository(clickhouse as any);
  });

  // ── ingest ────────────────────────────────────────────────────────────────

  describe('ingest()', () => {
    it('should delegate to clickhouse.insertMetrics when dataPoints are provided', async () => {
      // Arrange
      const dataPoints = [makeDataPoint(), makeDataPoint({ metricName: 'cpu_usage' })];

      // Act
      await repo.ingest(dataPoints);

      // Assert
      expect(clickhouse.insertMetrics).toHaveBeenCalledTimes(1);
      const inserted = clickhouse.insertMetrics.mock.calls[0][0] as unknown[];
      expect(inserted).toHaveLength(2);
    });

    it('should return without calling ClickHouse when dataPoints array is empty', async () => {
      // Arrange & Act
      await repo.ingest([]);

      // Assert
      expect(clickhouse.insertMetrics).not.toHaveBeenCalled();
    });

    it('should map MetricDataPoint fields to ClickHouse record shape', async () => {
      // Arrange
      const dp = makeDataPoint({ metricName: 'latency_ms', value: 123.45 });

      // Act
      await repo.ingest([dp]);

      // Assert
      const records = clickhouse.insertMetrics.mock.calls[0][0] as Record<string, unknown>[];
      expect(records[0]).toMatchObject({
        metric_name: 'latency_ms',
        value: 123.45,
        service_name: 'api-gateway',
        organization_id: ORG_ID,
      });
    });
  });

  // ── query ─────────────────────────────────────────────────────────────────

  describe('query()', () => {
    it('should return empty metrics array when ClickHouse returns no rows', async () => {
      // Arrange — first call: table discovery, second: data query
      client.query
        .mockResolvedValueOnce(buildMockResult([{ table: 'metrics' }]))
        .mockResolvedValueOnce(buildMockResult([]));

      // Act
      const result = await repo.query(makeFilter());

      // Assert
      expect(result.metrics).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should build SQL containing parseDateTime64BestEffort for time range params', async () => {
      // Arrange
      client.query
        .mockResolvedValueOnce(buildMockResult([{ table: 'metrics' }]))
        .mockResolvedValueOnce(buildMockResult([]));

      // Act
      await repo.query(makeFilter());

      // Assert — second call is the actual data query
      const dataQueryCall = client.query.mock.calls[1];
      const sql: string = dataQueryCall[0].query;
      expect(sql).toContain('parseDateTime64BestEffort');
    });

    it('should include metricName filter in SQL params when provided', async () => {
      // Arrange
      client.query
        .mockResolvedValueOnce(buildMockResult([{ table: 'metrics' }]))
        .mockResolvedValueOnce(buildMockResult([]));

      const filter = makeFilter({ metricName: 'cpu_usage' });

      // Act
      await repo.query(filter);

      // Assert
      const dataQueryCall = client.query.mock.calls[1];
      const sql: string = dataQueryCall[0].query;
      expect(sql).toContain('metric_name');
      expect(dataQueryCall[0].query_params).toMatchObject({ metricName: 'cpu_usage' });
    });

    it('should include serviceName filter in query params when provided', async () => {
      // Arrange
      client.query
        .mockResolvedValueOnce(buildMockResult([{ table: 'metrics' }]))
        .mockResolvedValueOnce(buildMockResult([]));

      const filter = makeFilter({ serviceName: 'payment-service' });

      // Act
      await repo.query(filter);

      // Assert
      const dataQueryCall = client.query.mock.calls[1];
      expect(dataQueryCall[0].query_params).toMatchObject({ serviceName: 'payment-service' });
    });

    it('should return cached result without hitting ClickHouse on cache hit', async () => {
      // Arrange
      const cached = { metrics: [makeDataPoint()], total: 1 };
      mockCache.get.mockReturnValueOnce(cached);

      // Act
      const result = await repo.query(makeFilter());

      // Assert
      expect(result).toBe(cached);
      expect(client.query).not.toHaveBeenCalled();
    });

    it('should store result in cache after a successful ClickHouse query', async () => {
      // Arrange
      const row = { metricName: 'http_requests_total', value: 10 };
      client.query
        .mockResolvedValueOnce(buildMockResult([{ table: 'metrics' }]))
        .mockResolvedValueOnce(buildMockResult([row]));

      // Act
      await repo.query(makeFilter());

      // Assert
      expect(mockCache.set).toHaveBeenCalled();
    });

    it('should propagate ClickHouse errors to the caller', async () => {
      // Arrange
      client.query
        .mockResolvedValueOnce(buildMockResult([{ table: 'metrics' }]))
        .mockRejectedValueOnce(new Error('ClickHouse: connection refused'));

      // Act & Assert
      await expect(repo.query(makeFilter())).rejects.toThrow('ClickHouse: connection refused');
    });
  });

  // ── getMetricNames ────────────────────────────────────────────────────────

  describe('getMetricNames()', () => {
    it('should return distinct metric names from ClickHouse', async () => {
      // Arrange
      client.query
        .mockResolvedValueOnce(buildMockResult([{ table: 'metrics' }]))
        .mockResolvedValueOnce(
          buildMockResult([{ metric_name: 'cpu_usage' }, { metric_name: 'memory_usage' }]),
        );

      // Act
      const result = await repo.getMetricNames(ORG_ID);

      // Assert
      expect(result).toEqual(['cpu_usage', 'memory_usage']);
    });

    it('should return empty array when no metrics exist for the organization', async () => {
      // Arrange
      client.query
        .mockResolvedValueOnce(buildMockResult([{ table: 'metrics' }]))
        .mockResolvedValueOnce(buildMockResult([]));

      // Act
      const result = await repo.getMetricNames(ORG_ID);

      // Assert
      expect(result).toEqual([]);
    });
  });

  // ── getServiceNames ───────────────────────────────────────────────────────

  describe('getServiceNames()', () => {
    it('should return distinct service names from the metrics table', async () => {
      // Arrange
      client.query.mockResolvedValue(
        buildMockResult([{ service_name: 'api-gateway' }, { service_name: 'auth-service' }]),
      );

      // Act
      const result = await repo.getServiceNames(ORG_ID);

      // Assert
      expect(result).toEqual(['api-gateway', 'auth-service']);
    });

    it('should pass organizationId as a query param when fetching service names', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.getServiceNames(ORG_ID);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ organizationId: ORG_ID });
    });
  });

  // ── getLabels ─────────────────────────────────────────────────────────────

  describe('getLabels()', () => {
    it('should aggregate label values from multiple result rows', async () => {
      // Arrange
      client.query
        .mockResolvedValueOnce(buildMockResult([{ table: 'metrics' }]))
        .mockResolvedValueOnce(
          buildMockResult([
            { attrs: { method: 'GET', status: '200' } },
            { attrs: { method: 'POST', status: '201' } },
          ]),
        );

      // Act
      const result = await repo.getLabels('http_requests_total', ORG_ID);

      // Assert
      expect(result['method']).toEqual(expect.arrayContaining(['GET', 'POST']));
      expect(result['status']).toEqual(expect.arrayContaining(['200', '201']));
    });

    it('should return empty object when no labels exist for the metric', async () => {
      // Arrange
      client.query
        .mockResolvedValueOnce(buildMockResult([{ table: 'metrics' }]))
        .mockResolvedValueOnce(buildMockResult([]));

      // Act
      const result = await repo.getLabels('unknown_metric', ORG_ID);

      // Assert
      expect(result).toEqual({});
    });
  });
});

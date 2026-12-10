/**
 * Unit tests for ExemplarsClickHouseRepository
 *
 * Covers: ingest(), query(), getForMetric(), getForTrace()
 * All ClickHouse client interactions are mocked — no real DB connection.
 */

import { ExemplarsClickHouseRepository } from '../exemplars/infrastructure/persistence/ExemplarsClickHouseRepository';
import { Exemplar, ExemplarQueryFilter } from '../exemplars/domain/repositories/IExemplarsRepository';

// ─── Cache mock ───────────────────────────────────────────────────────────────
// Factory must be self-contained — it runs before const declarations are live.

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

function buildMockClient(rows: unknown[] = []) {
  return {
    query: jest.fn().mockResolvedValue(buildMockResult(rows)),
    insert: jest.fn().mockResolvedValue(undefined),
  };
}

function buildMockClickhouse(client: ReturnType<typeof buildMockClient>) {
  return {
    getClient: jest.fn().mockReturnValue(client),
    qualifyTable: jest.fn((table: string) => `telemetryflow_db.${table}`),
    getDatabase: jest.fn().mockReturnValue('telemetryflow_db'),
  };
}

// ─── Fixtures ────────────────────────────────────────────────────────────────

const ORG_ID = 'org-exemplars-001';
const TRACE_ID = 'trace-exemplar-001';
const FROM = new Date('2026-01-01T00:00:00.000Z');
const TO = new Date('2026-01-01T01:00:00.000Z');

function makeExemplar(overrides: Partial<Exemplar> = {}): Exemplar {
  return {
    timestamp: new Date('2026-01-01T00:10:00.000Z'),
    metricName: 'http_request_duration_seconds',
    value: 0.235,
    traceId: TRACE_ID,
    spanId: 'span-111',
    labels: { method: 'GET', status: '200' },
    filteredLabels: {},
    serviceName: 'api-gateway',
    organizationId: ORG_ID,
    ...overrides,
  };
}

function makeFilter(overrides: Partial<ExemplarQueryFilter> = {}): ExemplarQueryFilter {
  return {
    organizationId: ORG_ID,
    from: FROM,
    to: TO,
    ...overrides,
  };
}

function makeExemplarRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    timestamp: '2026-01-01 00:10:00.000',
    metricName: 'http_request_duration_seconds',
    value: 0.235,
    traceId: TRACE_ID,
    spanId: 'span-111',
    labels: { method: 'GET' },
    filteredLabels: {},
    serviceName: 'api-gateway',
    organizationId: ORG_ID,
    workspaceId: null,
    tenantId: null,
    ...overrides,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('ExemplarsClickHouseRepository', () => {
  let client: ReturnType<typeof buildMockClient>;
  let clickhouse: ReturnType<typeof buildMockClickhouse>;
  let repo: ExemplarsClickHouseRepository;

  beforeEach(() => {
    jest.clearAllMocks();
    const cacheModule = jest.requireMock('@/shared/cache/MetricsCache');
    cacheModule.getModuleCache().get.mockReturnValue(undefined);

    client = buildMockClient([]);
    clickhouse = buildMockClickhouse(client);
    repo = new ExemplarsClickHouseRepository(clickhouse as any);
  });

  // ── ingest ────────────────────────────────────────────────────────────────

  describe('ingest()', () => {
    it('should call client.insert when exemplars are provided', async () => {
      // Arrange
      const exemplars = [makeExemplar(), makeExemplar({ spanId: 'span-222', value: 0.450 })];

      // Act
      await repo.ingest(exemplars);

      // Assert
      expect(client.insert).toHaveBeenCalledTimes(1);
      const call = client.insert.mock.calls[0][0];
      expect(call.values).toHaveLength(2);
    });

    it('should not call ClickHouse when exemplars array is empty', async () => {
      // Arrange & Act
      await repo.ingest([]);

      // Assert
      expect(client.insert).not.toHaveBeenCalled();
    });

    it('should map Exemplar fields to ClickHouse record shape', async () => {
      // Arrange
      const exemplar = makeExemplar({ metricName: 'rpc_duration_ms', value: 12.5 });

      // Act
      await repo.ingest([exemplar]);

      // Assert
      const call = client.insert.mock.calls[0][0];
      const record = call.values[0] as Record<string, unknown>;
      expect(record).toMatchObject({
        metric_name: 'rpc_duration_ms',
        value: 12.5,
        trace_id: TRACE_ID,
        span_id: 'span-111',
        service_name: 'api-gateway',
        organization_id: ORG_ID,
      });
    });

    it('should convert timestamp using ClickHouse-compatible format (no T or Z)', async () => {
      // Arrange
      const exemplar = makeExemplar({ timestamp: new Date('2026-06-15T14:30:00.500Z') });

      // Act
      await repo.ingest([exemplar]);

      // Assert
      const call = client.insert.mock.calls[0][0];
      const record = call.values[0] as Record<string, unknown>;
      const tsStr = record['timestamp'] as string;
      expect(tsStr).not.toContain('T');
      expect(tsStr).not.toContain('Z');
    });
  });

  // ── query ─────────────────────────────────────────────────────────────────

  describe('query()', () => {
    it('should return exemplars within the specified time range', async () => {
      // Arrange
      const rows = [makeExemplarRow(), makeExemplarRow({ spanId: 'span-222' })];
      client.query.mockResolvedValue(buildMockResult(rows));

      // Act
      const result = await repo.query(makeFilter());

      // Assert
      expect(result.exemplars).toHaveLength(2);
      expect(result.total).toBe(2);
    });

    it('should return empty exemplars array when ClickHouse returns no rows', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.query(makeFilter());

      // Assert
      expect(result.exemplars).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should build SQL containing DateTime64(3) typed params for time range', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.query(makeFilter());

      // Assert
      const call = client.query.mock.calls[0];
      const sql: string = call[0].query;
      expect(sql).toContain('DateTime64(3)');
    });

    it('should apply metricName filter when provided', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));
      const filter = makeFilter({ metricName: 'cpu_usage_percent' });

      // Act
      await repo.query(filter);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ metricName: 'cpu_usage_percent' });
    });

    it('should apply traceId filter when provided', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));
      const filter = makeFilter({ traceId: TRACE_ID });

      // Act
      await repo.query(filter);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ traceId: TRACE_ID });
    });

    it('should apply serviceName filter when provided', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));
      const filter = makeFilter({ serviceName: 'payment-service' });

      // Act
      await repo.query(filter);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ serviceName: 'payment-service' });
    });

    it('should return cached result without querying ClickHouse on cache hit', async () => {
      // Arrange
      const cached = { exemplars: [makeExemplar()], total: 1 };
      const cacheModule = jest.requireMock('@/shared/cache/MetricsCache');
      cacheModule.getModuleCache().get.mockReturnValueOnce(cached);

      // Act
      const result = await repo.query(makeFilter());

      // Assert
      expect(result).toBe(cached);
      expect(client.query).not.toHaveBeenCalled();
    });

    it('should store the result in cache after a successful ClickHouse call', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([makeExemplarRow()]));

      // Act
      await repo.query(makeFilter());

      // Assert
      const cacheModule = jest.requireMock('@/shared/cache/MetricsCache');
      expect(cacheModule.getModuleCache().set).toHaveBeenCalled();
    });

    it('should propagate ClickHouse errors to the caller', async () => {
      // Arrange
      client.query.mockRejectedValueOnce(new Error('ClickHouse: table not found'));

      // Act & Assert
      await expect(repo.query(makeFilter())).rejects.toThrow('ClickHouse: table not found');
    });
  });

  // ── getForMetric (findByMetricSeries) ────────────────────────────────────

  describe('getForMetric()', () => {
    it('should return exemplars for the given metric name within the time range', async () => {
      // Arrange
      const rows = [
        makeExemplarRow({ metricName: 'http_request_duration_seconds' }),
        makeExemplarRow({ metricName: 'http_request_duration_seconds', spanId: 'span-333' }),
      ];
      client.query.mockResolvedValue(buildMockResult(rows));

      // Act
      const result = await repo.getForMetric(
        'http_request_duration_seconds',
        ORG_ID,
        FROM,
        TO,
      );

      // Assert
      expect(result).toHaveLength(2);
    });

    it('should return empty array when no exemplars exist for the metric in the time range', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.getForMetric('nonexistent_metric', ORG_ID, FROM, TO);

      // Assert
      expect(result).toEqual([]);
    });

    it('should pass metricName and organizationId as query params', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.getForMetric('cpu_usage', ORG_ID, FROM, TO);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({
        metricName: 'cpu_usage',
        organizationId: ORG_ID,
      });
    });

    it('should apply the provided limit to results', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.getForMetric('cpu_usage', ORG_ID, FROM, TO, 10);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ limit: 10 });
    });
  });

  // ── getForTrace (findByTraceId cross-reference) ───────────────────────────

  describe('getForTrace()', () => {
    it('should return exemplars that reference the given traceId', async () => {
      // Arrange
      const rows = [
        makeExemplarRow({ traceId: TRACE_ID }),
        makeExemplarRow({ traceId: TRACE_ID, spanId: 'span-444' }),
      ];
      client.query.mockResolvedValue(buildMockResult(rows));

      // Act
      const result = await repo.getForTrace(TRACE_ID, ORG_ID);

      // Assert
      expect(result).toHaveLength(2);
    });

    it('should return empty array when no exemplars reference the traceId', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.getForTrace('nonexistent-trace', ORG_ID);

      // Assert
      expect(result).toEqual([]);
    });

    it('should pass traceId and organizationId as query params when cross-referencing', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.getForTrace(TRACE_ID, ORG_ID);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ traceId: TRACE_ID, organizationId: ORG_ID });
    });
  });
});

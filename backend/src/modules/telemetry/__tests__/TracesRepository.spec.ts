/**
 * Unit tests for TracesClickHouseRepository
 *
 * Covers: ingest(), query(), getTrace(), getServiceMap(),
 *         getServiceNames(), getOperations(), getLatencyStats()
 * All ClickHouse client interactions are mocked — no real DB connection.
 */

import { TracesClickHouseRepository } from '../traces/infrastructure/persistence/TracesClickHouseRepository';
import { Span, TraceQueryFilter } from '../traces/domain/repositories/ITracesRepository';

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
    insertTraces: jest.fn().mockResolvedValue(undefined),
  };
}

// ─── Fixtures ────────────────────────────────────────────────────────────────

const ORG_ID = 'org-traces-001';
const TRACE_ID = 'aabbccdd00112233aabbccdd00112233';

function makeSpan(overrides: Partial<Span> = {}): Span {
  return {
    timestamp: new Date('2026-01-01T00:00:00.000Z'),
    traceId: TRACE_ID,
    spanId: 'span-001',
    spanName: 'GET /api/users',
    spanKind: 'SERVER',
    serviceName: 'api-gateway',
    statusCode: 'STATUS_CODE_OK',
    durationNs: 5_000_000,
    resourceAttributes: {},
    spanAttributes: {},
    events: [],
    links: [],
    organizationId: ORG_ID,
    ...overrides,
  };
}

function makeFilter(overrides: Partial<TraceQueryFilter> = {}): TraceQueryFilter {
  return {
    organizationId: ORG_ID,
    from: new Date('2026-01-01T00:00:00.000Z'),
    to: new Date('2026-01-01T01:00:00.000Z'),
    ...overrides,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('TracesClickHouseRepository', () => {
  let client: ReturnType<typeof buildMockClient>;
  let clickhouse: ReturnType<typeof buildMockClickhouse>;
  let repo: TracesClickHouseRepository;

  beforeEach(() => {
    jest.clearAllMocks();
    const cacheModule = jest.requireMock('@/shared/cache/MetricsCache');
    cacheModule.getModuleCache().get.mockReturnValue(undefined);

    client = buildMockClient([]);
    clickhouse = buildMockClickhouse(client);
    repo = new TracesClickHouseRepository(clickhouse as any);
  });

  // ── ingest ────────────────────────────────────────────────────────────────

  describe('ingest()', () => {
    it('should delegate to clickhouse.insertTraces when spans are provided', async () => {
      // Arrange
      const spans = [makeSpan(), makeSpan({ spanId: 'span-002' })];

      // Act
      await repo.ingest(spans);

      // Assert
      expect(clickhouse.insertTraces).toHaveBeenCalledTimes(1);
      const inserted = clickhouse.insertTraces.mock.calls[0][0] as unknown[];
      expect(inserted).toHaveLength(2);
    });

    it('should not call ClickHouse when spans array is empty', async () => {
      // Arrange & Act
      await repo.ingest([]);

      // Assert
      expect(clickhouse.insertTraces).not.toHaveBeenCalled();
    });

    it('should map Span fields to ClickHouse record shape', async () => {
      // Arrange
      const span = makeSpan({ spanName: 'POST /payment', durationNs: 1_500_000 });

      // Act
      await repo.ingest([span]);

      // Assert
      const records = clickhouse.insertTraces.mock.calls[0][0] as Record<string, unknown>[];
      expect(records[0]).toMatchObject({
        trace_id: TRACE_ID,
        span_name: 'POST /payment',
        duration_ns: 1_500_000,
        service_name: 'api-gateway',
        organization_id: ORG_ID,
      });
    });
  });

  // ── query ─────────────────────────────────────────────────────────────────

  describe('query()', () => {
    it('should return empty traces array when ClickHouse returns no rows', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.query(makeFilter());

      // Assert
      expect(result.traces).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should build SQL containing parseDateTime64BestEffort for time params', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.query(makeFilter());

      // Assert
      const call = client.query.mock.calls[0];
      const sql: string = call[0].query;
      expect(sql).toContain('parseDateTime64BestEffort');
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

    it('should apply operation (spanName) filter when provided', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));
      const filter = makeFilter({ spanName: 'GET /health' });

      // Act
      await repo.query(filter);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ spanName: 'GET /health' });
    });

    it('should apply statusCode filter when provided', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));
      const filter = makeFilter({ statusCode: 'STATUS_CODE_ERROR' });

      // Act
      await repo.query(filter);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ statusCode: 'STATUS_CODE_ERROR' });
    });

    it('should apply duration filters when minDurationMs and maxDurationMs are provided', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));
      const filter = makeFilter({ minDurationMs: 100, maxDurationMs: 5000 });

      // Act
      await repo.query(filter);

      // Assert
      const call = client.query.mock.calls[0];
      const sql: string = call[0].query;
      expect(sql).toMatch(/duration/i);
    });

    it('should use provided limit and offset for pagination', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.query(makeFilter(), 25, 50);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ limit: 25, offset: 50 });
    });

    it('should return cached result without querying ClickHouse on cache hit', async () => {
      // Arrange
      const cached = { traces: [makeSpan()], total: 1 };
      const cacheModule = jest.requireMock('@/shared/cache/MetricsCache');
      cacheModule.getModuleCache().get.mockReturnValueOnce(cached);

      // Act
      const result = await repo.query(makeFilter());

      // Assert
      expect(result).toBe(cached);
      expect(client.query).not.toHaveBeenCalled();
    });

    it('should propagate ClickHouse errors to the caller', async () => {
      // Arrange
      client.query.mockRejectedValueOnce(new Error('ClickHouse: query timeout'));

      // Act & Assert
      await expect(repo.query(makeFilter())).rejects.toThrow('ClickHouse: query timeout');
    });
  });

  // ── getTrace (findByTraceId) ──────────────────────────────────────────────

  describe('getTrace()', () => {
    it('should return all spans for the given traceId', async () => {
      // Arrange
      const spanRows = [
        { traceId: TRACE_ID, spanId: 'span-001', spanName: 'root-span' },
        { traceId: TRACE_ID, spanId: 'span-002', spanName: 'child-span', parentSpanId: 'span-001' },
      ];
      client.query.mockResolvedValue(buildMockResult(spanRows));

      // Act
      const result = await repo.getTrace(TRACE_ID, ORG_ID);

      // Assert
      expect(result).toHaveLength(2);
      expect(result.every((s: Span) => s.traceId === TRACE_ID)).toBe(true);
    });

    it('should return empty array when trace does not exist', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.getTrace('nonexistent-trace', ORG_ID);

      // Assert
      expect(result).toEqual([]);
    });

    it('should pass traceId and organizationId as query params', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.getTrace(TRACE_ID, ORG_ID);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ traceId: TRACE_ID, organizationId: ORG_ID });
    });
  });

  // ── getServiceMap ─────────────────────────────────────────────────────────

  describe('getServiceMap()', () => {
    it('should return nodes and edges from service interaction data', async () => {
      // Arrange
      const nodeRows = [
        { serviceName: 'api-gateway', spanCount: 100, errorCount: 5, avgDurationMs: 50 },
        { serviceName: 'auth-service', spanCount: 80, errorCount: 2, avgDurationMs: 20 },
      ];
      const edgeRows = [
        { source: 'api-gateway', target: 'auth-service', callCount: 80, errorCount: 2, avgDurationMs: 20 },
      ];
      client.query
        .mockResolvedValueOnce(buildMockResult(nodeRows))
        .mockResolvedValueOnce(buildMockResult(edgeRows));

      // Act
      const result = await repo.getServiceMap(
        ORG_ID,
        new Date('2026-01-01T00:00:00.000Z'),
        new Date('2026-01-01T01:00:00.000Z'),
      );

      // Assert
      expect(result.nodes).toHaveLength(2);
      expect(result.edges).toHaveLength(1);
      expect(result.nodes[0].serviceName).toBe('api-gateway');
      expect(result.edges[0].source).toBe('api-gateway');
      expect(result.edges[0].target).toBe('auth-service');
    });

    it('should return empty nodes and edges when no trace data exists', async () => {
      // Arrange
      client.query
        .mockResolvedValueOnce(buildMockResult([]))
        .mockResolvedValueOnce(buildMockResult([]));

      // Act
      const result = await repo.getServiceMap(
        ORG_ID,
        new Date('2026-01-01T00:00:00.000Z'),
        new Date('2026-01-01T01:00:00.000Z'),
      );

      // Assert
      expect(result.nodes).toEqual([]);
      expect(result.edges).toEqual([]);
    });
  });

  // ── getServiceNames ───────────────────────────────────────────────────────

  describe('getServiceNames()', () => {
    it('should return distinct service names from traces table', async () => {
      // Arrange
      client.query.mockResolvedValue(
        buildMockResult([{ service_name: 'api-gateway' }, { service_name: 'auth-service' }]),
      );

      // Act
      const result = await repo.getServiceNames(ORG_ID);

      // Assert
      expect(result).toEqual(['api-gateway', 'auth-service']);
    });
  });

  // ── getOperations ─────────────────────────────────────────────────────────

  describe('getOperations()', () => {
    it('should return span names for the given service', async () => {
      // Arrange
      client.query.mockResolvedValue(
        buildMockResult([{ span_name: 'GET /api/users' }, { span_name: 'POST /api/users' }]),
      );

      // Act
      const result = await repo.getOperations('api-gateway', ORG_ID);

      // Assert
      expect(result).toEqual(['GET /api/users', 'POST /api/users']);
    });

    it('should return empty array when service has no recorded operations', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.getOperations('unknown-service', ORG_ID);

      // Assert
      expect(result).toEqual([]);
    });
  });

  // ── getLatencyStats ───────────────────────────────────────────────────────

  describe('getLatencyStats()', () => {
    it('should return p50, p95, p99, and avg latency values', async () => {
      // Arrange
      const statsRow = { p50: 45, p95: 120, p99: 250, avg: 60 };
      client.query.mockResolvedValue(buildMockResult([statsRow]));

      // Act
      const result = await repo.getLatencyStats(makeFilter());

      // Assert
      expect(result.p50).toBe(45);
      expect(result.p95).toBe(120);
      expect(result.p99).toBe(250);
      expect(result.avg).toBe(60);
    });

    it('should return zero stats when no trace data exists in the filter range', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.getLatencyStats(makeFilter());

      // Assert
      expect(result.p50).toBe(0);
      expect(result.p95).toBe(0);
      expect(result.p99).toBe(0);
      expect(result.avg).toBe(0);
    });
  });
});

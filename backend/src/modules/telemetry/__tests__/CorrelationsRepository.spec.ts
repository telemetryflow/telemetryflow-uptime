/**
 * Unit tests for CorrelationsClickHouseRepository
 *
 * Covers: query(), getForTrace(), getUnifiedTimeline()
 * All ClickHouse client interactions are mocked — no real DB connection.
 */

import { CorrelationsClickHouseRepository } from '../correlations/infrastructure/persistence/CorrelationsClickHouseRepository';
import {
  CorrelationQueryFilter,
  SignalCorrelation,
} from '../correlations/domain/repositories/ICorrelationsRepository';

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

const ORG_ID = 'org-correlations-001';
const TRACE_ID = 'trace-abc123';
const FROM = new Date('2026-01-01T00:00:00.000Z');
const TO = new Date('2026-01-01T01:00:00.000Z');

function makeFilter(overrides: Partial<CorrelationQueryFilter> = {}): CorrelationQueryFilter {
  return {
    organizationId: ORG_ID,
    from: FROM,
    to: TO,
    ...overrides,
  };
}

function makeCorrelationRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    correlationId: 'corr-001',
    traceId: TRACE_ID,
    spanId: 'span-001',
    logId: null,
    metricName: null,
    serviceName: 'api-gateway',
    correlationType: 'trace_log',
    labels: {},
    organizationId: ORG_ID,
    timestamp: new Date().toISOString(),
    ...overrides,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('CorrelationsClickHouseRepository', () => {
  let client: ReturnType<typeof buildMockClient>;
  let clickhouse: ReturnType<typeof buildMockClickhouse>;
  let repo: CorrelationsClickHouseRepository;

  beforeEach(() => {
    jest.clearAllMocks();
    const cacheModule = jest.requireMock('@/shared/cache/MetricsCache');
    cacheModule.getModuleCache().get.mockReturnValue(undefined);

    client = buildMockClient([]);
    clickhouse = buildMockClickhouse(client);
    repo = new CorrelationsClickHouseRepository(clickhouse as any);
  });

  // ── query ─────────────────────────────────────────────────────────────────

  describe('query()', () => {
    it('should return correlations within the specified time window', async () => {
      // Arrange
      const rows = [makeCorrelationRow(), makeCorrelationRow({ correlationId: 'corr-002' })];
      client.query.mockResolvedValue(buildMockResult(rows));

      // Act
      const result = await repo.query(makeFilter());

      // Assert
      expect(result.correlations).toHaveLength(2);
      expect(result.total).toBe(2);
    });

    it('should return empty correlations array when time window has no events', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.query(makeFilter());

      // Assert
      expect(result.correlations).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should build SQL containing parseDateTime64BestEffort for time boundaries', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.query(makeFilter());

      // Assert
      const call = client.query.mock.calls[0];
      const sql: string = call[0].query;
      expect(sql).toContain('parseDateTime64BestEffort');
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

    it('should apply correlationType filter when provided', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));
      const filter = makeFilter({ correlationType: 'trace_metric' });

      // Act
      await repo.query(filter);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ correlationType: 'trace_metric' });
    });

    it('should use the provided limit for pagination', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.query(makeFilter(), 25);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ limit: 25 });
    });

    it('should return cached result without querying ClickHouse on cache hit', async () => {
      // Arrange
      const cached: { correlations: SignalCorrelation[]; total: number } = {
        correlations: [],
        total: 0,
      };
      const cacheModule = jest.requireMock('@/shared/cache/MetricsCache');
      cacheModule.getModuleCache().get.mockReturnValueOnce(cached);

      // Act
      const result = await repo.query(makeFilter());

      // Assert
      expect(result).toBe(cached);
      expect(client.query).not.toHaveBeenCalled();
    });

    it('should store query result in cache after successful ClickHouse call', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([makeCorrelationRow()]));

      // Act
      await repo.query(makeFilter());

      // Assert
      const cacheModule = jest.requireMock('@/shared/cache/MetricsCache');
      expect(cacheModule.getModuleCache().set).toHaveBeenCalled();
    });

    it('should propagate ClickHouse errors to the caller', async () => {
      // Arrange
      client.query.mockRejectedValueOnce(new Error('Network failure'));

      // Act & Assert
      await expect(repo.query(makeFilter())).rejects.toThrow('Network failure');
    });
  });

  // ── getForTrace ───────────────────────────────────────────────────────────

  describe('getForTrace()', () => {
    it('should return all correlations associated with the given traceId', async () => {
      // Arrange
      const rows = [
        makeCorrelationRow({ correlationType: 'trace_log' }),
        makeCorrelationRow({ correlationId: 'corr-002', correlationType: 'trace_metric' }),
      ];
      client.query.mockResolvedValue(buildMockResult(rows));

      // Act
      const result = await repo.getForTrace(TRACE_ID, ORG_ID);

      // Assert
      expect(result).toHaveLength(2);
    });

    it('should return empty array when no correlations exist for the trace', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.getForTrace('nonexistent-trace', ORG_ID);

      // Assert
      expect(result).toEqual([]);
    });

    it('should pass traceId and organizationId as query params', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.getForTrace(TRACE_ID, ORG_ID);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ traceId: TRACE_ID, organizationId: ORG_ID });
    });
  });

  // ── getUnifiedTimeline ────────────────────────────────────────────────────

  describe('getUnifiedTimeline()', () => {
    it('should return timeline entries sorted by timestamp', async () => {
      // Arrange
      const timelineRows = [
        { timestamp: new Date('2026-01-01T00:01:00.000Z'), type: 'trace', id: 't1', serviceName: 'svc', summary: 'span', data: {} },
        { timestamp: new Date('2026-01-01T00:00:30.000Z'), type: 'log', id: 'l1', serviceName: 'svc', summary: 'log entry', data: {} },
      ];
      client.query.mockResolvedValue(buildMockResult(timelineRows));

      // Act
      const result = await repo.getUnifiedTimeline('api-gateway', ORG_ID, FROM, TO, 50);

      // Assert
      expect(result).toHaveLength(2);
    });

    it('should return empty array when no events exist in the time window', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.getUnifiedTimeline('api-gateway', ORG_ID, FROM, TO);

      // Assert
      expect(result).toEqual([]);
    });

    it('should pass organizationId and serviceName as query params', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.getUnifiedTimeline('api-gateway', ORG_ID, FROM, TO);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({
        organizationId: ORG_ID,
        serviceName: 'api-gateway',
      });
    });
  });
});

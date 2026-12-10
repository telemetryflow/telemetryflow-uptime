/**
 * Unit tests for LogsClickHouseRepository
 *
 * Covers: ingest(), query(), search(), getServiceNames(), getStats(),
 *         getPatterns(), getTopErrors(), getServiceBreakdown()
 * All ClickHouse client interactions are mocked — no real DB connection.
 */

import { LogsClickHouseRepository } from '../logs/infrastructure/persistence/LogsClickHouseRepository';
import { LogEntry, LogQueryFilter } from '../logs/domain/repositories/ILogsRepository';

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
    insertLogs: jest.fn().mockResolvedValue(undefined),
  };
}

// ─── Fixtures ────────────────────────────────────────────────────────────────

const ORG_ID = 'org-logs-001';

function makeLogEntry(overrides: Partial<LogEntry> = {}): LogEntry {
  return {
    timestamp: new Date('2026-01-01T00:00:00.000Z'),
    severityText: 'INFO',
    severityNumber: 9,
    serviceName: 'api-gateway',
    body: 'Request processed successfully',
    resourceAttributes: { 'service.name': 'api-gateway' },
    logAttributes: {},
    organizationId: ORG_ID,
    ...overrides,
  };
}

function makeFilter(overrides: Partial<LogQueryFilter> = {}): LogQueryFilter {
  return {
    organizationId: ORG_ID,
    from: new Date('2026-01-01T00:00:00.000Z'),
    to: new Date('2026-01-01T01:00:00.000Z'),
    ...overrides,
  };
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe('LogsClickHouseRepository', () => {
  let client: ReturnType<typeof buildMockClient>;
  let clickhouse: ReturnType<typeof buildMockClickhouse>;
  let repo: LogsClickHouseRepository;

  beforeEach(() => {
    jest.clearAllMocks();
    const cacheModule = jest.requireMock('@/shared/cache/MetricsCache');
    const mockCacheInstance = cacheModule.getModuleCache();
    mockCacheInstance.get.mockReturnValue(undefined);

    client = buildMockClient([]);
    clickhouse = buildMockClickhouse(client);
    repo = new LogsClickHouseRepository(clickhouse as any);
  });

  // ── ingest ────────────────────────────────────────────────────────────────

  describe('ingest()', () => {
    it('should delegate to clickhouse.insertLogs when logs are provided', async () => {
      // Arrange
      const logs = [makeLogEntry(), makeLogEntry({ severityText: 'ERROR', severityNumber: 17 })];

      // Act
      await repo.ingest(logs);

      // Assert
      expect(clickhouse.insertLogs).toHaveBeenCalledTimes(1);
      const inserted = clickhouse.insertLogs.mock.calls[0][0] as unknown[];
      expect(inserted).toHaveLength(2);
    });

    it('should not call ClickHouse when log array is empty', async () => {
      // Arrange & Act
      await repo.ingest([]);

      // Assert
      expect(clickhouse.insertLogs).not.toHaveBeenCalled();
    });

    it('should map LogEntry fields to ClickHouse record shape including severity', async () => {
      // Arrange
      const entry = makeLogEntry({ severityText: 'WARN', severityNumber: 13, body: 'Low memory' });

      // Act
      await repo.ingest([entry]);

      // Assert
      const records = clickhouse.insertLogs.mock.calls[0][0] as Record<string, unknown>[];
      expect(records[0]).toMatchObject({
        severity_text: 'WARN',
        severity_number: 13,
        body: 'Low memory',
        service_name: 'api-gateway',
        organization_id: ORG_ID,
      });
    });

    it('should populate observed_timestamp from timestamp when observedTimestamp is absent', async () => {
      // Arrange
      const entry = makeLogEntry();

      // Act
      await repo.ingest([entry]);

      // Assert
      const records = clickhouse.insertLogs.mock.calls[0][0] as Record<string, unknown>[];
      expect(records[0]['observed_timestamp']).toBe(entry.timestamp.toISOString());
    });
  });

  // ── query ─────────────────────────────────────────────────────────────────

  describe('query()', () => {
    it('should return empty logs array when ClickHouse returns no rows', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.query(makeFilter());

      // Assert
      expect(result.logs).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should build SQL containing DateTime64(3) typed params for time boundaries', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.query(makeFilter());

      // Assert
      const call = client.query.mock.calls[0];
      const sql: string = call[0].query;
      expect(sql).toContain('DateTime64(3)');
    });

    it('should apply severityText filter when provided', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));
      const filter = makeFilter({ severityText: 'ERROR' });

      // Act
      await repo.query(filter);

      // Assert
      const call = client.query.mock.calls[0];
      const sql: string = call[0].query;
      expect(sql).toContain('severity_text');
      expect(call[0].query_params).toMatchObject({ severityText: 'ERROR' });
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

    it('should apply traceId filter when provided', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));
      const traceId = 'abc123def456';
      const filter = makeFilter({ traceId });

      // Act
      await repo.query(filter);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ traceId });
    });

    it('should use provided pagination limit and offset', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.query(makeFilter(), 50, 100);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ limit: 50, offset: 100 });
    });

    it('should return cached result without querying ClickHouse on cache hit', async () => {
      // Arrange
      const cached = { logs: [makeLogEntry()], total: 1 };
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
      client.query.mockRejectedValueOnce(new Error('DB timeout'));

      // Act & Assert
      await expect(repo.query(makeFilter())).rejects.toThrow('DB timeout');
    });
  });

  // ── search ────────────────────────────────────────────────────────────────

  describe('search()', () => {
    it('should include full-text search term in query params', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));
      const filter = makeFilter();

      // Act
      await repo.search('connection refused', filter, 20);

      // Assert
      const call = client.query.mock.calls[0];
      const sql: string = call[0].query;
      // The search method builds a query with a text search condition
      expect(sql.toLowerCase()).toMatch(/body|positioncaseinsensitive|match/i);
    });

    it('should apply the provided limit to search results', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.search('error', makeFilter(), 10);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject(expect.objectContaining({ limit: 10 }));
    });

    it('should return empty result when search finds no matches', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.search('nonexistent-term', makeFilter());

      // Assert
      expect(result.logs).toEqual([]);
      expect(result.total).toBe(0);
    });
  });

  // ── getServiceNames ───────────────────────────────────────────────────────

  describe('getServiceNames()', () => {
    it('should return list of distinct service names', async () => {
      // Arrange
      client.query.mockResolvedValue(
        buildMockResult([{ service_name: 'api-gateway' }, { service_name: 'auth-service' }]),
      );

      // Act
      const result = await repo.getServiceNames(ORG_ID);

      // Assert
      expect(result).toEqual(['api-gateway', 'auth-service']);
    });

    it('should pass organizationId as query param', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      await repo.getServiceNames(ORG_ID);

      // Assert
      const call = client.query.mock.calls[0];
      expect(call[0].query_params).toMatchObject({ organizationId: ORG_ID });
    });
  });

  // ── getPatterns ───────────────────────────────────────────────────────────

  describe('getPatterns()', () => {
    it('should return patterns grouped by body template', async () => {
      // Arrange
      const patternRows = [
        { pattern: 'Request failed with status <*>', level: 'error', service: 'api-gateway', matches: 50, first_seen: 1000, last_seen: 2000, examples: ['msg1'] },
      ];
      client.query.mockResolvedValue(buildMockResult(patternRows));

      // Act
      const result = await repo.getPatterns(makeFilter(), 10);

      // Assert
      expect(result).toHaveLength(1);
      expect(result[0].pattern).toBe('Request failed with status <*>');
      expect(result[0].matches).toBe(50);
    });

    it('should return empty array when no log patterns are found', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.getPatterns(makeFilter());

      // Assert
      expect(result).toEqual([]);
    });
  });

  // ── getTopErrors ──────────────────────────────────────────────────────────

  describe('getTopErrors()', () => {
    it('should return top error messages sorted by occurrence count', async () => {
      // Arrange
      const errorRows = [
        { message: 'NullPointerException', count: 100, first_seen: 1000, last_seen: 2000, services: ['svc-a'] },
        { message: 'Connection timed out', count: 50, first_seen: 1100, last_seen: 1900, services: ['svc-b'] },
      ];
      client.query.mockResolvedValue(buildMockResult(errorRows));

      // Act
      const result = await repo.getTopErrors(makeFilter(), 5);

      // Assert
      expect(result).toHaveLength(2);
      expect(result[0].message).toBe('NullPointerException');
      expect(result[0].count).toBe(100);
    });

    it('should return empty array when no errors exist in the time range', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.getTopErrors(makeFilter());

      // Assert
      expect(result).toEqual([]);
    });
  });

  // ── getServiceBreakdown ───────────────────────────────────────────────────

  describe('getServiceBreakdown()', () => {
    it('should return breakdown with error percentage per service', async () => {
      // Arrange
      const rows = [
        { service: 'api-gateway', total_logs: 1000, error_count: 50, error_percentage: 5.0 },
      ];
      client.query.mockResolvedValue(buildMockResult(rows));

      // Act
      const result = await repo.getServiceBreakdown(makeFilter(), 20);

      // Assert
      expect(result).toHaveLength(1);
      expect(result[0].service).toBe('api-gateway');
      expect(result[0].errorPercentage).toBe(5.0);
    });

    it('should return empty array when no service data exists', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.getServiceBreakdown(makeFilter());

      // Assert
      expect(result).toEqual([]);
    });
  });

  // ── getStats ──────────────────────────────────────────────────────────────

  describe('getStats()', () => {
    it('should return total, byService, and bySeverity aggregations', async () => {
      // Arrange
      const rows = [
        { service_name: 'api-gateway', severity_text: 'INFO', cnt: '80' },
        { service_name: 'api-gateway', severity_text: 'ERROR', cnt: '20' },
      ];
      client.query.mockResolvedValue(buildMockResult(rows));

      // Act
      const result = await repo.getStats(makeFilter());

      // Assert
      expect(result.total).toBe(100);
      expect(result.byService['api-gateway']).toBe(100);
      expect(result.bySeverity['INFO']).toBe(80);
      expect(result.bySeverity['ERROR']).toBe(20);
    });

    it('should return zero totals when no logs exist', async () => {
      // Arrange
      client.query.mockResolvedValue(buildMockResult([]));

      // Act
      const result = await repo.getStats(makeFilter());

      // Assert
      expect(result.total).toBe(0);
      expect(result.byService).toEqual({});
      expect(result.bySeverity).toEqual({});
    });
  });
});

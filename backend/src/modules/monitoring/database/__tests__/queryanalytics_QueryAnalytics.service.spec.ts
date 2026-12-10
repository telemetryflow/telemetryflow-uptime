import { QueryAnalyticsService } from '../db-query-analytics/application/services/QueryAnalytics.service';

describe('QueryAnalyticsService', () => {
  let service: QueryAnalyticsService;
  let qanRepo: {
    listQueriesUnified: jest.Mock;
    getQueryDetailUnified: jest.Mock;
    getQueryExamplesUnified: jest.Mock;
    getLoadSparklineUnified: jest.Mock;
    getFilterOptionsUnified: jest.Mock;
  };

  beforeEach(() => {
    qanRepo = {
      listQueriesUnified: jest.fn(),
      getQueryDetailUnified: jest.fn(),
      getQueryExamplesUnified: jest.fn(),
      getLoadSparklineUnified: jest.fn(),
      getFilterOptionsUnified: jest.fn(),
    };

    service = new QueryAnalyticsService(qanRepo as any);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('listQueries', () => {
    it('should delegate to qanRepo.listQueriesUnified', async () => {
      const params = {
        organizationId: 'a0000000-0000-0000-0000-000000000001',
        engine: 'mysql',
        page: 1,
        pageSize: 25,
        from: '2026-01-01T00:00:00Z',
        to: '2026-01-31T23:59:59Z',
      };
      const expectedResult = {
        queries: [{ queryId: 'q1', fingerprint: 'SELECT *' }],
        total: 1,
        page: 1,
        pageSize: 25,
      };
      qanRepo.listQueriesUnified.mockResolvedValue(expectedResult);

      const result = await service.listQueries(params);

      expect(qanRepo.listQueriesUnified).toHaveBeenCalledWith(params);
      expect(result).toEqual(expectedResult);
    });

    it('should pass all filter parameters', async () => {
      const params = {
        organizationId: 'a0000000-0000-0000-0000-000000000001',
        instanceId: 'inst-001',
        engine: 'clickhouse',
        schema: 'test_schema',
        user: 'admin',
        host: 'db1.example.com',
        queryKind: 'SELECT',
        minDurationMs: 500,
        sort: 'avg_time',
        order: 'ASC' as const,
        page: 3,
        pageSize: 10,
        from: '2026-06-01T00:00:00Z',
        to: '2026-06-10T00:00:00Z',
      };
      qanRepo.listQueriesUnified.mockResolvedValue({ queries: [], total: 0, page: 3, pageSize: 10 });

      await service.listQueries(params);

      expect(qanRepo.listQueriesUnified).toHaveBeenCalledWith(params);
    });

    it('should handle empty results', async () => {
      qanRepo.listQueriesUnified.mockResolvedValue({ queries: [], total: 0, page: 1, pageSize: 50 });

      const result = await service.listQueries({ organizationId: 'org-empty' });

      expect(result.queries).toEqual([]);
      expect(result.total).toBe(0);
    });

    it('should cache results and not hit the repo twice for the same key', async () => {
      const params = { organizationId: 'org-cache', engine: 'mysql', page: 1, pageSize: 25 };
      qanRepo.listQueriesUnified.mockResolvedValue({ queries: [], total: 0, page: 1, pageSize: 25 });

      await service.listQueries(params);
      await service.listQueries(params);

      expect(qanRepo.listQueriesUnified).toHaveBeenCalledTimes(1);
    });
  });

  describe('getQueryDetail', () => {
    // service signature: (organizationId, instanceId, engine, queryId, from, to, agentId?)
    const ORG = 'a0000000-0000-0000-0000-000000000001';
    const INSTANCE = 'inst-001';
    const ENGINE = 'mysql';
    const FROM = '2026-01-01T00:00:00Z';
    const TO = '2026-01-31T23:59:59Z';
    // The service uses a process-wide module cache keyed by (org, queryId, from,
    // to, agentId, engine). Give each test a unique queryId so cached results
    // from an earlier test never leak into a later one.
    let QUERY_ID = 'query-000';
    let baseArgs: readonly [string, string, string, string, string, string];
    beforeEach(() => {
      QUERY_ID = `query-${Math.random().toString(36).slice(2)}`;
      baseArgs = [ORG, INSTANCE, ENGINE, QUERY_ID, FROM, TO] as const;
    });

    it('should return null when query detail is null', async () => {
      qanRepo.getQueryDetailUnified.mockResolvedValue(null);
      qanRepo.getQueryExamplesUnified.mockResolvedValue([]);
      qanRepo.getLoadSparklineUnified.mockResolvedValue([]);

      const result = await service.getQueryDetail(...baseArgs);

      expect(result).toBeNull();
    });

    it('should return assembled response when query is found', async () => {
      const queryDetail = {
        queryId: 'query-001',
        fingerprint: 'SELECT * FROM users WHERE id = ?',
        queryText: 'SELECT * FROM users WHERE id = ?',
        schema: 'mydb',
        engine: 'mysql',
        calls: 1500,
        totalDurationMs: 3200,
        avgDurationMs: 2.13,
        maxDurationMs: 45.6,
        p95DurationMs: 12.3,
        p99DurationMs: 30.1,
        rowsExamined: 15000,
        rowsSent: 1500,
        rowsAffected: 0,
        tmpTables: 0,
        tmpDiskTables: 0,
        noIndexUsed: false,
        firstSeen: '2026-01-01T10:00:00Z',
        lastSeen: '2026-01-31T22:00:00Z',
      };
      const examples = [
        { timestamp: '2026-01-15T12:00:00Z', queryText: 'SELECT * FROM users WHERE id = 42', durationMs: 2.5, rowsSent: 1, rowsExamined: 1, schema: 'mydb' },
      ];
      const sparkline = [100, 120, 80, 95, 110, 130, 90, 105, 115, 100, 125, 85];

      qanRepo.getQueryDetailUnified.mockResolvedValue(queryDetail);
      qanRepo.getQueryExamplesUnified.mockResolvedValue(examples);
      qanRepo.getLoadSparklineUnified.mockResolvedValue(sparkline);

      const result = await service.getQueryDetail(...baseArgs);

      // explain is derived from ioStats (none here) → null.
      // tables are derived from the SQL text (FROM users) with the query schema.
      // timeDistribution is derived from avgDurationMs (2.13 → "1-10ms" bucket).
      expect(result).toEqual({
        query: { ...queryDetail, loadSparkline: sparkline },
        examples,
        explain: null,
        tables: [
          { schema: 'mydb', table: 'users', accessType: 'Reference', rowsRead: 0 },
        ],
        timeDistribution: [
          { range: '1-10ms', count: 1500, percentage: 100 },
        ],
      });
    });

    it('should call the 3 *Unified repo methods in parallel with the correct args', async () => {
      qanRepo.getQueryDetailUnified.mockResolvedValue({ queryId: 'q1' });
      qanRepo.getQueryExamplesUnified.mockResolvedValue([]);
      qanRepo.getLoadSparklineUnified.mockResolvedValue([0, 0, 0]);

      await service.getQueryDetail(...baseArgs);

      // agentId is not passed → undefined; engine is threaded through last.
      expect(qanRepo.getQueryDetailUnified).toHaveBeenCalledWith(
        ORG, QUERY_ID, FROM, TO, undefined, ENGINE,
      );
      // examples limit defaults to QAN_EXAMPLE_LIMIT (20).
      expect(qanRepo.getQueryExamplesUnified).toHaveBeenCalledWith(
        ORG, QUERY_ID, FROM, TO, 20, undefined, ENGINE,
      );
      // sparkline uses a fixed 12 buckets.
      expect(qanRepo.getLoadSparklineUnified).toHaveBeenCalledWith(
        ORG, QUERY_ID, FROM, TO, 12, undefined, ENGINE,
      );
    });

    it('should thread agentId through to all 3 repo methods when provided', async () => {
      qanRepo.getQueryDetailUnified.mockResolvedValue({ queryId: 'q1' });
      qanRepo.getQueryExamplesUnified.mockResolvedValue([]);
      qanRepo.getLoadSparklineUnified.mockResolvedValue([]);

      await service.getQueryDetail(ORG, INSTANCE, ENGINE, QUERY_ID, FROM, TO, 'agent-123');

      expect(qanRepo.getQueryDetailUnified).toHaveBeenCalledWith(
        ORG, QUERY_ID, FROM, TO, 'agent-123', ENGINE,
      );
      expect(qanRepo.getQueryExamplesUnified).toHaveBeenCalledWith(
        ORG, QUERY_ID, FROM, TO, 20, 'agent-123', ENGINE,
      );
      expect(qanRepo.getLoadSparklineUnified).toHaveBeenCalledWith(
        ORG, QUERY_ID, FROM, TO, 12, 'agent-123', ENGINE,
      );
    });

    it('should still call all repo methods even when query is null', async () => {
      qanRepo.getQueryDetailUnified.mockResolvedValue(null);
      qanRepo.getQueryExamplesUnified.mockResolvedValue([]);
      qanRepo.getLoadSparklineUnified.mockResolvedValue([]);

      await service.getQueryDetail(...baseArgs);

      expect(qanRepo.getQueryDetailUnified).toHaveBeenCalledTimes(1);
      expect(qanRepo.getQueryExamplesUnified).toHaveBeenCalledTimes(1);
      expect(qanRepo.getLoadSparklineUnified).toHaveBeenCalledTimes(1);
    });

    it('should include loadSparkline in the query object', async () => {
      const sparkline = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120];
      qanRepo.getQueryDetailUnified.mockResolvedValue({ queryId: 'q1', fingerprint: 'SELECT 1' });
      qanRepo.getQueryExamplesUnified.mockResolvedValue([]);
      qanRepo.getLoadSparklineUnified.mockResolvedValue(sparkline);

      const result = await service.getQueryDetail(...baseArgs);

      expect(result!.query.loadSparkline).toEqual(sparkline);
    });

    it('should set explain to null when no I/O stats are present', async () => {
      qanRepo.getQueryDetailUnified.mockResolvedValue({ queryId: 'q1' });
      qanRepo.getQueryExamplesUnified.mockResolvedValue([]);
      qanRepo.getLoadSparklineUnified.mockResolvedValue([]);

      const result = await service.getQueryDetail(...baseArgs);

      expect(result!.explain).toBeNull();
    });
  });

  describe('getFilterOptions', () => {
    // service signature: (organizationId, engine?, instanceId?, agentId?, from?, to?)
    // repo signature:    (organizationId, agentId?, from?, to?, engine?)
    it('should delegate to qanRepo.getFilterOptionsUnified with re-ordered args', async () => {
      const filters = [
        {
          name: 'Schema',
          values: [
            { value: 'public', count: 150, percentage: 75.0 },
            { value: 'test', count: 50, percentage: 25.0 },
          ],
        },
      ];
      qanRepo.getFilterOptionsUnified.mockResolvedValue(filters);

      const result = await service.getFilterOptions(
        'a0000000-0000-0000-0000-000000000001',
        'mysql',       // engine
        'inst-001',    // instanceId (not forwarded to repo)
        'agent-9',     // agentId
        '2026-01-01T00:00:00Z',
        '2026-01-31T23:59:59Z',
      );

      // repo order: (organizationId, agentId, from, to, engine)
      expect(qanRepo.getFilterOptionsUnified).toHaveBeenCalledWith(
        'a0000000-0000-0000-0000-000000000001',
        'agent-9',
        '2026-01-01T00:00:00Z',
        '2026-01-31T23:59:59Z',
        'mysql',
      );
      expect(result).toEqual(filters);
    });

    it('should pass undefined for optional params', async () => {
      qanRepo.getFilterOptionsUnified.mockResolvedValue([]);

      await service.getFilterOptions('a0000000-0000-0000-0000-000000000001');

      expect(qanRepo.getFilterOptionsUnified).toHaveBeenCalledWith(
        'a0000000-0000-0000-0000-000000000001', undefined, undefined, undefined, undefined,
      );
    });

    it('should return empty array when no filters available', async () => {
      qanRepo.getFilterOptionsUnified.mockResolvedValue([]);

      const result = await service.getFilterOptions('org-empty');

      expect(result).toEqual([]);
    });
  });
});

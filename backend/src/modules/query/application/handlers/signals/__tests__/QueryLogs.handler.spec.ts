import {
  QueryLogsHandler,
  GetLogSeverityLevelsHandler,
  GetLogCountBySeverityHandler,
} from '../QueryLogs.handler';
import { TenantContext } from '../../../../domain/value-objects/TenantContext';
import { TimeRange } from '../../../../domain/value-objects/TimeRange';

jest.mock('@/shared/clickhouse/clickhouse.service');
jest.mock('@/shared/cache/MetricsCache', () => ({
  MetricsCache: { buildKey: jest.fn(() => 'mock-cache-key') },
  getModuleCache: jest.fn(() => ({
    get: jest.fn().mockReturnValue(undefined),
    set: jest.fn(),
  })),
}));
jest.mock('../../../../infrastructure/query-builders/clickhouse', () => ({
  LogsQueryBuilder: jest.fn().mockImplementation(() => mockLogsBuilder),
}));

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { getModuleCache } from '@/shared/cache/MetricsCache';

let mockLogsBuilder: Record<string, jest.Mock>;

const makeTenantCtx = () => TenantContext.create({ organizationId: 'org-123' });
const makeTimeRange = () =>
  TimeRange.create(
    new Date('2026-01-01T00:00:00.000Z'),
    new Date('2026-01-01T01:00:00.000Z'),
  );

describe('QueryLogsHandler', () => {
  let handler: QueryLogsHandler;
  let clickhouseService: jest.Mocked<ClickHouseService>;
  let cache: { get: jest.Mock; set: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();

    mockLogsBuilder = {
      tenantContext: jest.fn().mockReturnThis(),
      timeRange:     jest.fn().mockReturnThis(),
      applyFilter:   jest.fn().mockReturnThis(),
      limit:         jest.fn().mockReturnThis(),
      offset:        jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({
        data: [{ body: 'Error occurred', severity_text: 'ERROR' }],
        total: 1,
      }),
    };

    clickhouseService = new ClickHouseService({} as any) as jest.Mocked<ClickHouseService>;
    cache = { get: jest.fn().mockReturnValue(undefined), set: jest.fn() };
    (getModuleCache as jest.Mock).mockReturnValue(cache);

    handler = new QueryLogsHandler(clickhouseService);
  });

  describe('execute', () => {
    it('should return log data from the builder', async () => {
      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
      } as any;

      const result = await handler.execute(query);

      expect(result.data).toHaveLength(1);
      expect(result.total).toBe(1);
      expect(result.metadata.dataSource).toBe('clickhouse');
      expect(result.metadata.cached).toBe(false);
    });

    it('should return cached result on cache hit', async () => {
      const cachedResult = { data: [{ body: 'cached' }], total: 1, metadata: { cached: true } } as any;
      cache.get.mockReturnValue(cachedResult);

      const query = { tenantContext: makeTenantCtx(), timeRange: makeTimeRange() } as any;

      const result = await handler.execute(query);

      expect(result).toBe(cachedResult);
      expect(mockLogsBuilder.execute).not.toHaveBeenCalled();
    });

    it('should apply default limit of 1000 when pagination is absent', async () => {
      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
      } as any;

      await handler.execute(query);

      expect(mockLogsBuilder.limit).toHaveBeenCalledWith(1000);
    });

    it('should apply pagination limit and offset when provided', async () => {
      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
        pagination: { page: 3, limit: 200, offset: 400 },
      } as any;

      const result = await handler.execute(query);

      expect(mockLogsBuilder.limit).toHaveBeenCalledWith(200);
      expect(mockLogsBuilder.offset).toHaveBeenCalledWith(400);
      expect(result.pagination?.page).toBe(3);
      expect(result.pagination?.limit).toBe(200);
    });

    it('should apply filter via applyFilter when filter is provided', async () => {
      const filter = { severityText: 'ERROR', serviceName: 'api' };
      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
        filter,
      } as any;

      await handler.execute(query);

      expect(mockLogsBuilder.applyFilter).toHaveBeenCalledWith(filter);
    });

    it('should store result in cache after execution', async () => {
      const query = { tenantContext: makeTenantCtx(), timeRange: makeTimeRange() } as any;

      await handler.execute(query);

      expect(cache.set).toHaveBeenCalledWith('mock-cache-key', expect.any(Object));
    });

    it('should compute correct pagination metadata', async () => {
      mockLogsBuilder.execute.mockResolvedValue({ data: [], total: 50 });

      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
        pagination: { page: 1, limit: 20, offset: 0 },
      } as any;

      const result = await handler.execute(query);

      expect(result.pagination?.totalPages).toBe(Math.ceil(50 / 20));
      expect(result.pagination?.hasNext).toBe(true);
      expect(result.pagination?.hasPrev).toBe(false);
    });
  });
});

describe('GetLogSeverityLevelsHandler', () => {
  let handler: GetLogSeverityLevelsHandler;
  let clickhouseService: jest.Mocked<ClickHouseService>;
  let cache: { get: jest.Mock; set: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();

    mockLogsBuilder = {
      tenantContext:      jest.fn().mockReturnThis(),
      getSeverityLevels:  jest.fn().mockResolvedValue(['TRACE', 'DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL']),
    };

    clickhouseService = new ClickHouseService({} as any) as jest.Mocked<ClickHouseService>;
    cache = { get: jest.fn().mockReturnValue(undefined), set: jest.fn() };
    (getModuleCache as jest.Mock).mockReturnValue(cache);

    handler = new GetLogSeverityLevelsHandler(clickhouseService);
  });

  it('should return severity levels from the builder', async () => {
    const query = { tenantContext: makeTenantCtx() } as any;

    const result = await handler.execute(query);

    expect(result).toContain('ERROR');
    expect(result).toContain('INFO');
    expect(mockLogsBuilder.getSeverityLevels).toHaveBeenCalledTimes(1);
  });

  it('should return cached levels on cache hit', async () => {
    cache.get.mockReturnValue(['INFO', 'ERROR']);

    const result = await handler.execute({ tenantContext: makeTenantCtx() } as any);

    expect(result).toEqual(['INFO', 'ERROR']);
    expect(mockLogsBuilder.getSeverityLevels).not.toHaveBeenCalled();
  });
});

describe('GetLogCountBySeverityHandler', () => {
  let handler: GetLogCountBySeverityHandler;
  let clickhouseService: jest.Mocked<ClickHouseService>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockLogsBuilder = {
      tenantContext:       jest.fn().mockReturnThis(),
      timeRange:           jest.fn().mockReturnThis(),
      getCountBySeverity:  jest.fn().mockResolvedValue({ INFO: 500, ERROR: 30, WARN: 120 }),
    };

    clickhouseService = new ClickHouseService({} as any) as jest.Mocked<ClickHouseService>;
    handler = new GetLogCountBySeverityHandler(clickhouseService);
  });

  it('should return counts keyed by severity level', async () => {
    const query = {
      tenantContext: makeTenantCtx(),
      timeRange: makeTimeRange(),
    } as any;

    const result = await handler.execute(query);

    expect(result['ERROR']).toBe(30);
    expect(result['INFO']).toBe(500);
    expect(mockLogsBuilder.getCountBySeverity).toHaveBeenCalledTimes(1);
  });
});

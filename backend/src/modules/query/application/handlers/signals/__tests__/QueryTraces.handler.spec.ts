import {
  QueryTracesHandler,
  GetTraceByIdHandler,
  GetTraceSummariesHandler,
  GetTraceServiceNamesHandler,
  GetSpanNamesHandler,
} from '../QueryTraces.handler';
import { TenantContext } from '../../../../domain/value-objects/TenantContext';
import { TimeRange } from '../../../../domain/value-objects/TimeRange';
import { NotFoundException } from '@nestjs/common';

jest.mock('@/shared/clickhouse/clickhouse.service');
jest.mock('@/shared/cache/MetricsCache', () => ({
  MetricsCache: { buildKey: jest.fn(() => 'mock-cache-key') },
  getModuleCache: jest.fn(() => ({
    get: jest.fn().mockReturnValue(undefined),
    set: jest.fn(),
  })),
}));
jest.mock('../../../../infrastructure/query-builders/clickhouse', () => ({
  TracesQueryBuilder: jest.fn().mockImplementation(() => mockTracesBuilder),
}));

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { getModuleCache } from '@/shared/cache/MetricsCache';

let mockTracesBuilder: Record<string, jest.Mock>;

const makeTenantCtx = () => TenantContext.create({ organizationId: 'org-123' });
const makeTimeRange = () =>
  TimeRange.create(
    new Date('2026-01-01T00:00:00.000Z'),
    new Date('2026-01-01T01:00:00.000Z'),
  );

describe('QueryTracesHandler', () => {
  let handler: QueryTracesHandler;
  let clickhouseService: jest.Mocked<ClickHouseService>;
  let cache: { get: jest.Mock; set: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();

    mockTracesBuilder = {
      tenantContext: jest.fn().mockReturnThis(),
      timeRange:     jest.fn().mockReturnThis(),
      applyFilter:   jest.fn().mockReturnThis(),
      limit:         jest.fn().mockReturnThis(),
      offset:        jest.fn().mockReturnThis(),
      execute: jest.fn().mockResolvedValue({
        data: [{ traceId: 'abc123', spanId: 'span001', durationMs: 42 }],
        total: 1,
      }),
    };

    clickhouseService = new ClickHouseService({} as any) as jest.Mocked<ClickHouseService>;
    cache = { get: jest.fn().mockReturnValue(undefined), set: jest.fn() };
    (getModuleCache as jest.Mock).mockReturnValue(cache);

    handler = new QueryTracesHandler(clickhouseService);
  });

  describe('execute', () => {
    it('should return trace data and metadata', async () => {
      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
      } as any;

      const result = await handler.execute(query);

      expect(result.data).toHaveLength(1);
      expect(result.data[0]).toHaveProperty('traceId', 'abc123');
      expect(result.metadata.dataSource).toBe('clickhouse');
      expect(result.metadata.cached).toBe(false);
    });

    it('should return cached result on cache hit', async () => {
      const cached = { data: [{ traceId: 'cached' }], total: 1, metadata: {} } as any;
      cache.get.mockReturnValue(cached);

      const result = await handler.execute({
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
      } as any);

      expect(result).toBe(cached);
      expect(mockTracesBuilder.execute).not.toHaveBeenCalled();
    });

    it('should apply default limit of 100 when pagination is absent', async () => {
      await handler.execute({
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
      } as any);

      expect(mockTracesBuilder.limit).toHaveBeenCalledWith(100);
    });

    it('should apply custom limit and offset from pagination', async () => {
      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
        pagination: { page: 2, limit: 50, offset: 50 },
      } as any;

      const result = await handler.execute(query);

      expect(mockTracesBuilder.limit).toHaveBeenCalledWith(50);
      expect(mockTracesBuilder.offset).toHaveBeenCalledWith(50);
      expect(result.pagination?.page).toBe(2);
    });

    it('should call applyFilter when a filter is provided', async () => {
      const filter = { serviceName: 'auth', hasError: true };
      await handler.execute({
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
        filter,
      } as any);

      expect(mockTracesBuilder.applyFilter).toHaveBeenCalledWith(filter);
    });

    it('should not call applyFilter when filter is absent', async () => {
      await handler.execute({
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
      } as any);

      expect(mockTracesBuilder.applyFilter).not.toHaveBeenCalled();
    });

    it('should cache the result after execution', async () => {
      await handler.execute({
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
      } as any);

      expect(cache.set).toHaveBeenCalledWith('mock-cache-key', expect.objectContaining({ data: expect.any(Array) }));
    });
  });
});

describe('GetTraceByIdHandler', () => {
  let handler: GetTraceByIdHandler;
  let clickhouseService: jest.Mocked<ClickHouseService>;
  let cache: { get: jest.Mock; set: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();

    mockTracesBuilder = {
      tenantContext: jest.fn().mockReturnThis(),
      getTrace: jest.fn().mockResolvedValue([
        { traceId: 'trace-abc', spanId: 'root' },
        { traceId: 'trace-abc', spanId: 'child-1' },
      ]),
    };

    clickhouseService = new ClickHouseService({} as any) as jest.Mocked<ClickHouseService>;
    cache = { get: jest.fn().mockReturnValue(undefined), set: jest.fn() };
    (getModuleCache as jest.Mock).mockReturnValue(cache);

    handler = new GetTraceByIdHandler(clickhouseService);
  });

  it('should return all spans for a given traceId', async () => {
    const query = { tenantContext: makeTenantCtx(), traceId: 'trace-abc' } as any;

    const result = await handler.execute(query);

    expect(result).toHaveLength(2);
    expect(mockTracesBuilder.getTrace).toHaveBeenCalledWith('trace-abc');
  });

  it('should throw NotFoundException when trace is not found', async () => {
    mockTracesBuilder.getTrace.mockResolvedValue([]);

    const query = { tenantContext: makeTenantCtx(), traceId: 'non-existent' } as any;

    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it('should return cached spans on cache hit', async () => {
    const cachedSpans = [{ traceId: 'trace-abc', spanId: 'cached' }];
    cache.get.mockReturnValue(cachedSpans);

    const result = await handler.execute({ tenantContext: makeTenantCtx(), traceId: 'trace-abc' } as any);

    expect(result).toBe(cachedSpans);
    expect(mockTracesBuilder.getTrace).not.toHaveBeenCalled();
  });
});

describe('GetTraceSummariesHandler', () => {
  let handler: GetTraceSummariesHandler;
  let clickhouseService: jest.Mocked<ClickHouseService>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockTracesBuilder = {
      tenantContext:      jest.fn().mockReturnThis(),
      timeRange:          jest.fn().mockReturnThis(),
      applyFilter:        jest.fn().mockReturnThis(),
      limit:              jest.fn().mockReturnThis(),
      getTraceSummaries:  jest.fn().mockResolvedValue([
        { traceId: 'abc', serviceName: 'auth', totalSpans: 5, durationMs: 120 },
      ]),
    };

    clickhouseService = new ClickHouseService({} as any) as jest.Mocked<ClickHouseService>;
    handler = new GetTraceSummariesHandler(clickhouseService);
  });

  it('should return trace summaries with metadata', async () => {
    const query = {
      tenantContext: makeTenantCtx(),
      timeRange: makeTimeRange(),
    } as any;

    const result = await handler.execute(query);

    expect(result.data).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.metadata.dataSource).toBe('clickhouse');
  });

  it('should apply filter if provided', async () => {
    const filter = { serviceName: 'api-gateway' };
    await handler.execute({
      tenantContext: makeTenantCtx(),
      timeRange: makeTimeRange(),
      filter,
    } as any);

    expect(mockTracesBuilder.applyFilter).toHaveBeenCalledWith(filter);
  });
});

describe('GetTraceServiceNamesHandler', () => {
  let handler: GetTraceServiceNamesHandler;
  let clickhouseService: jest.Mocked<ClickHouseService>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockTracesBuilder = {
      tenantContext:   jest.fn().mockReturnThis(),
      limit:           jest.fn().mockReturnThis(),
      getServiceNames: jest.fn().mockResolvedValue(['auth', 'api-gateway', 'billing']),
    };

    clickhouseService = new ClickHouseService({} as any) as jest.Mocked<ClickHouseService>;
    handler = new GetTraceServiceNamesHandler(clickhouseService);
  });

  it('should return service names from builder', async () => {
    const result = await handler.execute({ tenantContext: makeTenantCtx() } as any);

    expect(result).toContain('auth');
    expect(result).toContain('billing');
  });
});

describe('GetSpanNamesHandler', () => {
  let handler: GetSpanNamesHandler;
  let clickhouseService: jest.Mocked<ClickHouseService>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockTracesBuilder = {
      tenantContext: jest.fn().mockReturnThis(),
      limit:         jest.fn().mockReturnThis(),
      getSpanNames:  jest.fn().mockResolvedValue(['POST /api/login', 'GET /api/users']),
    };

    clickhouseService = new ClickHouseService({} as any) as jest.Mocked<ClickHouseService>;
    handler = new GetSpanNamesHandler(clickhouseService);
  });

  it('should return span names from builder', async () => {
    const result = await handler.execute({
      tenantContext: makeTenantCtx(),
      serviceName: 'auth',
    } as any);

    expect(result).toContain('POST /api/login');
    expect(mockTracesBuilder.getSpanNames).toHaveBeenCalledWith('auth');
  });

  it('should call getSpanNames with undefined when serviceName is absent', async () => {
    await handler.execute({ tenantContext: makeTenantCtx() } as any);

    expect(mockTracesBuilder.getSpanNames).toHaveBeenCalledWith(undefined);
  });
});

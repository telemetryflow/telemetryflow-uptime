import { QueryMetricsHandler, GetMetricNamesHandler, GetLabelValuesHandler } from '../QueryMetrics.handler';
import { TenantContext } from '../../../../domain/value-objects/TenantContext';
import { TimeRange } from '../../../../domain/value-objects/TimeRange';
import { AggregationInterval, AggregationType } from '../../../../domain/value-objects/AggregationInterval';

// Mock shared infrastructure
jest.mock('@/shared/clickhouse/clickhouse.service');
jest.mock('@/shared/cache/MetricsCache', () => ({
  MetricsCache: { buildKey: jest.fn((_opts: unknown) => 'mock-cache-key') },
  getModuleCache: jest.fn(() => ({
    get: jest.fn().mockReturnValue(undefined),
    set: jest.fn(),
  })),
}));
jest.mock('../../../../infrastructure/query-builders/clickhouse', () => ({
  MetricsQueryBuilder: jest.fn().mockImplementation(() => mockMetricsBuilder),
}));

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { MetricsCache, getModuleCache } from '@/shared/cache/MetricsCache';
import { MetricsQueryBuilder } from '../../../../infrastructure/query-builders/clickhouse';

// Shared mutable builder mock — reset in beforeEach
let mockMetricsBuilder: Record<string, jest.Mock>;

const makeTenantCtx = () => TenantContext.create({ organizationId: 'org-123' });
const makeTimeRange = () =>
  TimeRange.create(
    new Date('2026-01-01T00:00:00.000Z'),
    new Date('2026-01-01T01:00:00.000Z'),
  );

describe('QueryMetricsHandler', () => {
  let handler: QueryMetricsHandler;
  let clickhouseService: jest.Mocked<ClickHouseService>;
  let cache: { get: jest.Mock; set: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();

    // Reset the builder fluent mock
    mockMetricsBuilder = {
      tenantContext: jest.fn().mockReturnThis(),
      timeRange:     jest.fn().mockReturnThis(),
      applyFilter:   jest.fn().mockReturnThis(),
      aggregate:     jest.fn().mockReturnThis(),
      interval:      jest.fn().mockReturnThis(),
      percentile:    jest.fn().mockReturnThis(),
      limit:         jest.fn().mockReturnThis(),
      offset:        jest.fn().mockReturnThis(),
      execute:       jest.fn().mockResolvedValue({ data: [{ value: 1.5 }], total: 1 }),
    };

    clickhouseService = new ClickHouseService({} as any) as jest.Mocked<ClickHouseService>;
    cache = { get: jest.fn().mockReturnValue(undefined), set: jest.fn() };
    (getModuleCache as jest.Mock).mockReturnValue(cache);

    handler = new QueryMetricsHandler(clickhouseService);
  });

  describe('execute', () => {
    it('should return data and pagination from the builder', async () => {
      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
        filter: undefined,
        options: undefined,
        pagination: undefined,
      } as any;

      const result = await handler.execute(query);

      expect(result.data).toEqual([{ value: 1.5 }]);
      expect(result.total).toBe(1);
      expect(result.metadata.dataSource).toBe('clickhouse');
      expect(result.metadata.cached).toBe(false);
    });

    it('should return cached result when cache has a hit', async () => {
      const cachedResult = { data: [{ value: 99 }], total: 1, metadata: { cached: true } } as any;
      cache.get.mockReturnValue(cachedResult);

      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
      } as any;

      const result = await handler.execute(query);

      expect(result).toBe(cachedResult);
      expect(mockMetricsBuilder.execute).not.toHaveBeenCalled();
    });

    it('should store result in cache after first execution', async () => {
      cache.get.mockReturnValue(undefined);

      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
      } as any;

      await handler.execute(query);

      expect(cache.set).toHaveBeenCalledWith('mock-cache-key', expect.any(Object));
    });

    it('should apply the aggregation option to the builder when provided', async () => {
      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
        options: { aggregation: AggregationType.AVG },
      } as any;

      await handler.execute(query);

      expect(mockMetricsBuilder.aggregate).toHaveBeenCalledWith(AggregationType.AVG, 'value', 'value');
    });

    it('should auto-select interval when none is provided', async () => {
      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(), // 1h → suggests '1m'
        options: {},
      } as any;

      await handler.execute(query);

      expect(mockMetricsBuilder.interval).toHaveBeenCalledWith(AggregationInterval.ONE_MINUTE);
    });

    it('should apply pagination limit and offset', async () => {
      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
        pagination: { page: 2, limit: 50, offset: 50 },
      } as any;

      const result = await handler.execute(query);

      expect(mockMetricsBuilder.limit).toHaveBeenCalledWith(50);
      expect(mockMetricsBuilder.offset).toHaveBeenCalledWith(50);
      expect(result.pagination).toBeDefined();
      expect(result.pagination?.page).toBe(2);
    });

    it('should include percentiles when options.percentiles is provided', async () => {
      const query = {
        tenantContext: makeTenantCtx(),
        timeRange: makeTimeRange(),
        options: { percentiles: [50, 95, 99] },
      } as any;

      await handler.execute(query);

      expect(mockMetricsBuilder.percentile).toHaveBeenCalledWith('value', [50, 95, 99]);
    });
  });
});

describe('GetMetricNamesHandler', () => {
  let handler: GetMetricNamesHandler;
  let clickhouseService: jest.Mocked<ClickHouseService>;
  let cache: { get: jest.Mock; set: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();

    mockMetricsBuilder = {
      tenantContext:    jest.fn().mockReturnThis(),
      limit:            jest.fn().mockReturnThis(),
      getMetricNames:   jest.fn().mockResolvedValue(['cpu_usage', 'http_requests_total']),
    };

    clickhouseService = new ClickHouseService({} as any) as jest.Mocked<ClickHouseService>;
    cache = { get: jest.fn().mockReturnValue(undefined), set: jest.fn() };
    (getModuleCache as jest.Mock).mockReturnValue(cache);

    handler = new GetMetricNamesHandler(clickhouseService);
  });

  it('should return metric names from the builder', async () => {
    const query = {
      tenantContext: makeTenantCtx(),
      limit: 100,
    } as any;

    const result = await handler.execute(query);

    expect(result).toContain('cpu_usage');
    expect(result).toContain('http_requests_total');
  });

  it('should return cached names on cache hit', async () => {
    cache.get.mockReturnValue(['cached_metric']);

    const query = { tenantContext: makeTenantCtx() } as any;
    const result = await handler.execute(query);

    expect(result).toEqual(['cached_metric']);
    expect(mockMetricsBuilder.getMetricNames).not.toHaveBeenCalled();
  });
});

describe('GetLabelValuesHandler', () => {
  let handler: GetLabelValuesHandler;
  let clickhouseService: jest.Mocked<ClickHouseService>;

  beforeEach(() => {
    jest.clearAllMocks();

    mockMetricsBuilder = {
      tenantContext:   jest.fn().mockReturnThis(),
      metricName:      jest.fn().mockReturnThis(),
      limit:           jest.fn().mockReturnThis(),
      getLabelValues:  jest.fn().mockResolvedValue(['production', 'staging']),
    };

    clickhouseService = new ClickHouseService({} as any) as jest.Mocked<ClickHouseService>;
    handler = new GetLabelValuesHandler(clickhouseService);
  });

  it('should return label values from the builder', async () => {
    const query = {
      tenantContext: makeTenantCtx(),
      labelName: 'environment',
      metricName: 'cpu_usage',
      limit: 50,
    } as any;

    const result = await handler.execute(query);

    expect(result).toContain('production');
    expect(mockMetricsBuilder.getLabelValues).toHaveBeenCalledWith('environment');
  });

  it('should apply metricName filter when provided', async () => {
    const query = {
      tenantContext: makeTenantCtx(),
      labelName: 'env',
      metricName: 'http_requests_total',
    } as any;

    await handler.execute(query);

    expect(mockMetricsBuilder.metricName).toHaveBeenCalledWith('http_requests_total');
  });
});

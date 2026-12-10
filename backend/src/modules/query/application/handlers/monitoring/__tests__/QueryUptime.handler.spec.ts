import {
  QueryUptimeMonitorsHandler,
  GetUptimeMonitorByIdHandler,
  GetUptimeMonitorStatsHandler,
  GetUptimeMonitorChecksHandler,
  GetUptimeMonitorDailyStatsHandler,
  GetUptimeMonitorHourlyStatsHandler,
  GetUptimeMonitorSSLTrendHandler,
  GetUptimeSSLSummaryHandler,
} from '../QueryUptime.handler';
import { TenantContext } from '../../../../domain/value-objects/TenantContext';
import { NotFoundException } from '@nestjs/common';

jest.mock('@/shared/clickhouse/clickhouse.service');
jest.mock('@/shared/cache/MetricsCache', () => ({
  MetricsCache: { buildKey: jest.fn(() => 'mock-cache-key') },
  getModuleCache: jest.fn(() => ({
    get: jest.fn().mockReturnValue(undefined),
    set: jest.fn(),
  })),
}));
jest.mock('@/shared/dto/pagination.dto', () => ({
  DEFAULT_QUERY_LIMIT: 50,
}));

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { getModuleCache } from '@/shared/cache/MetricsCache';

// Helper: build a mock TypeORM DataSource with a chainable QueryBuilder
function makeDataSource(
  rawOneResult: unknown = { id: 'monitor-001' },
  rawManyResult: unknown[] = [],
  countResult: unknown = { count: '3' },
) {
  const qb = {
    select:    jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    from:      jest.fn().mockReturnThis(),
    where:     jest.fn().mockReturnThis(),
    andWhere:  jest.fn().mockReturnThis(),
    orderBy:   jest.fn().mockReturnThis(),
    limit:     jest.fn().mockReturnThis(),
    offset:    jest.fn().mockReturnThis(),
    clone:     jest.fn().mockReturnThis(),
    getRawOne: jest.fn().mockResolvedValue(rawOneResult),
    getRawMany: jest.fn().mockResolvedValue(rawManyResult),
  };

  // clone() for count query
  const countQb = { ...qb, select: jest.fn().mockReturnThis(), getRawOne: jest.fn().mockResolvedValue(countResult) };
  qb.clone = jest.fn().mockReturnValue(countQb);

  return {
    createQueryBuilder: jest.fn().mockReturnValue(qb),
    _qb: qb,
    _countQb: countQb,
  };
}

// Helper: build a mock ClickHouseService with a queryable client
function makeClickHouseService(jsonData: unknown[] = []) {
  const client = {
    query: jest.fn().mockResolvedValue({
      json: jest.fn().mockResolvedValue(jsonData),
    }),
  };
  const svc = {
    getClient: jest.fn().mockReturnValue(client),
    _client: client,
  };
  return svc as unknown as jest.Mocked<ClickHouseService>;
}

const makeTenantCtx = () => TenantContext.create({ organizationId: 'org-123' });

// --------------------------------------------------------------------------
describe('QueryUptimeMonitorsHandler', () => {
  let handler: QueryUptimeMonitorsHandler;

  beforeEach(() => {
    jest.clearAllMocks();
    const ds = makeDataSource(
      undefined,
      [{ m_id: 'monitor-001', m_name: 'Homepage' }],
      { count: '1' },
    );
    handler = new QueryUptimeMonitorsHandler(ds as any);
  });

  it('should return paginated monitor list', async () => {
    const query = {
      tenantContext: makeTenantCtx(),
      pagination: { page: 1, limit: 10 },
    } as any;

    const result = await handler.execute(query);

    expect(result.total).toBe(1);
    expect(Array.isArray(result.data)).toBe(true);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(10);
  });

  it('should use default limit when pagination is absent', async () => {
    const query = { tenantContext: makeTenantCtx() } as any;
    const result = await handler.execute(query);
    expect(result.limit).toBe(50); // DEFAULT_QUERY_LIMIT mocked
  });

  it('should include hasNext and hasPrev flags', async () => {
    const query = { tenantContext: makeTenantCtx(), pagination: { page: 1, limit: 10 } } as any;
    const result = await handler.execute(query);
    expect(typeof result.hasNext).toBe('boolean');
    expect(typeof result.hasPrev).toBe('boolean');
  });
});

// --------------------------------------------------------------------------
describe('GetUptimeMonitorByIdHandler', () => {
  let handler: GetUptimeMonitorByIdHandler;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return the monitor row when found', async () => {
    const ds = makeDataSource({ m_id: 'monitor-001', m_name: 'Homepage' });
    handler = new GetUptimeMonitorByIdHandler(ds as any);

    const result = await handler.execute({
      tenantContext: makeTenantCtx(),
      monitorId: 'monitor-001',
    } as any);

    expect(result).toHaveProperty('m_id', 'monitor-001');
  });

  it('should throw NotFoundException when monitor is not found', async () => {
    const ds = makeDataSource(null);
    handler = new GetUptimeMonitorByIdHandler(ds as any);

    await expect(
      handler.execute({ tenantContext: makeTenantCtx(), monitorId: 'non-existent' } as any),
    ).rejects.toThrow(NotFoundException);
  });
});

// --------------------------------------------------------------------------
describe('GetUptimeMonitorStatsHandler', () => {
  let handler: GetUptimeMonitorStatsHandler;
  let ds: ReturnType<typeof makeDataSource>;
  let chSvc: jest.Mocked<ClickHouseService>;
  let cache: { get: jest.Mock; set: jest.Mock };

  beforeEach(() => {
    jest.clearAllMocks();

    // PostgreSQL: monitor exists
    ds = makeDataSource({ id: 'monitor-001' });

    // ClickHouse: return one row per query call
    chSvc = makeClickHouseService([
      { total_checks: '200', success_count: '190', failure_count: '10' },
    ]) as any;
    // Subsequent calls: avg response, and 4 windowed stats
    let chCallCount = 0;
    (chSvc._client.query as jest.Mock).mockImplementation(() => {
      chCallCount++;
      const rows: unknown[][] = [
        [{ total_checks: '200', success_count: '190', failure_count: '10' }],
        [{ avg_response_time: '45.2', max_response_time: '500', min_response_time: '10' }],
        [{ total_checks: '50', success_count: '48', p50: '40', p75: '60', p90: '80', p95: '100', p99: '200' }],
        [{ total_checks: '300', success_count: '290', p50: '40', p75: '60', p90: '80', p95: '100', p99: '200' }],
        [{ total_checks: '1000', success_count: '980', p50: '40', p75: '60', p90: '80', p95: '100', p99: '200' }],
        [{ total_checks: '2000', success_count: '1950', p50: '40', p75: '60', p90: '80', p95: '100', p99: '200' }],
      ];
      return Promise.resolve({
        json: jest.fn().mockResolvedValue(rows[chCallCount - 1] ?? [{}]),
      });
    });

    cache = { get: jest.fn().mockReturnValue(undefined), set: jest.fn() };
    (getModuleCache as jest.Mock).mockReturnValue(cache);

    handler = new GetUptimeMonitorStatsHandler(ds as any, chSvc);
  });

  it('should return uptimePercentage as a number', async () => {
    const query = {
      tenantContext: makeTenantCtx(),
      monitorId: 'monitor-001',
    } as any;

    const result = await handler.execute(query);

    expect(typeof result.uptimePercentage).toBe('number');
    expect(result.monitorId).toBe('monitor-001');
  });

  it('should throw NotFoundException when monitor does not exist', async () => {
    ds = makeDataSource(null);
    handler = new GetUptimeMonitorStatsHandler(ds as any, chSvc);

    await expect(
      handler.execute({ tenantContext: makeTenantCtx(), monitorId: 'not-found' } as any),
    ).rejects.toThrow(NotFoundException);
  });

  it('should return cached result on cache hit', async () => {
    const cachedStats = { monitorId: 'monitor-001', uptimePercentage: 99.9 };
    cache.get.mockReturnValue(cachedStats);

    const result = await handler.execute({ tenantContext: makeTenantCtx(), monitorId: 'monitor-001' } as any);

    expect(result).toBe(cachedStats);
    expect(chSvc.getClient).not.toHaveBeenCalled();
  });
});

// --------------------------------------------------------------------------
describe('GetUptimeMonitorChecksHandler', () => {
  let handler: GetUptimeMonitorChecksHandler;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return check history for a valid monitor', async () => {
    const checksData = [
      { c_id: 'check-1', c_status: 'up', c_checked_at: '2026-01-01T00:00:00Z' },
      { c_id: 'check-2', c_status: 'down', c_checked_at: '2026-01-01T00:05:00Z' },
    ];
    const ds = makeDataSource({ id: 'monitor-001' }, checksData);
    handler = new GetUptimeMonitorChecksHandler(ds as any);

    const result = await handler.execute({
      tenantContext: makeTenantCtx(),
      monitorId: 'monitor-001',
      limit: 100,
    } as any);

    expect(result.monitorId).toBe('monitor-001');
    expect(Array.isArray(result.data)).toBe(true);
  });

  it('should throw NotFoundException when monitor is not found', async () => {
    const ds = makeDataSource(null);
    handler = new GetUptimeMonitorChecksHandler(ds as any);

    await expect(
      handler.execute({ tenantContext: makeTenantCtx(), monitorId: 'missing' } as any),
    ).rejects.toThrow(NotFoundException);
  });
});

// --------------------------------------------------------------------------
describe('GetUptimeMonitorDailyStatsHandler', () => {
  let handler: GetUptimeMonitorDailyStatsHandler;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return per-day uptime stats', async () => {
    const ds = makeDataSource({ id: 'monitor-001' });
    const chSvc = makeClickHouseService([
      { day: '2026-01-01', total_checks: '288', success_count: '280', failure_count: '8' },
    ]) as any;
    handler = new GetUptimeMonitorDailyStatsHandler(ds as any, chSvc);

    const result = await handler.execute({
      tenantContext: makeTenantCtx(),
      monitorId: 'monitor-001',
      days: 30,
    } as any);

    expect(result.monitorId).toBe('monitor-001');
    expect(Array.isArray(result.days)).toBe(true);
    expect(result.days[0]).toHaveProperty('uptimePercentage');
    expect(result.days[0].uptimePercentage).toBeGreaterThanOrEqual(0);
  });

  it('should throw NotFoundException when monitor is not found', async () => {
    const ds = makeDataSource(null);
    const chSvc = makeClickHouseService([]) as any;
    handler = new GetUptimeMonitorDailyStatsHandler(ds as any, chSvc);

    await expect(
      handler.execute({ tenantContext: makeTenantCtx(), monitorId: 'missing', days: 30 } as any),
    ).rejects.toThrow(NotFoundException);
  });
});

// --------------------------------------------------------------------------
describe('GetUptimeMonitorHourlyStatsHandler', () => {
  let handler: GetUptimeMonitorHourlyStatsHandler;

  beforeEach(() => {
    jest.clearAllMocks();
    const ds = makeDataSource({ id: 'monitor-001' });
    const chSvc = makeClickHouseService([
      { hour: '2026-01-01T00:00:00Z', total_checks: '12', success_count: '12', failure_count: '0', avg_response_time: '35.5' },
    ]) as any;
    handler = new GetUptimeMonitorHourlyStatsHandler(ds as any, chSvc);
  });

  it('should return per-hour uptime stats with avgResponseTimeMs', async () => {
    const result = await handler.execute({
      tenantContext: makeTenantCtx(),
      monitorId: 'monitor-001',
      hours: 24,
    } as any);

    expect(result.monitorId).toBe('monitor-001');
    expect(Array.isArray(result.hours)).toBe(true);
    expect(typeof result.hours[0].avgResponseTimeMs).toBe('number');
  });

  it('should throw NotFoundException when monitor is not found', async () => {
    const ds = makeDataSource(null);
    const chSvc = makeClickHouseService([]) as any;
    handler = new GetUptimeMonitorHourlyStatsHandler(ds as any, chSvc);

    await expect(
      handler.execute({ tenantContext: makeTenantCtx(), monitorId: 'missing', hours: 24 } as any),
    ).rejects.toThrow(NotFoundException);
  });
});

// --------------------------------------------------------------------------
describe('GetUptimeMonitorSSLTrendHandler', () => {
  let handler: GetUptimeMonitorSSLTrendHandler;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return per-hour SSL days remaining', async () => {
    const ds = makeDataSource({ id: 'monitor-001' });
    const chSvc = makeClickHouseService([
      { hour: '2026-01-01T00:00:00Z', min_ssl_days: '45' },
    ]) as any;
    handler = new GetUptimeMonitorSSLTrendHandler(ds as any, chSvc);

    const result = await handler.execute({
      tenantContext: makeTenantCtx(),
      monitorId: 'monitor-001',
      hours: 24,
    } as any);

    expect(result.monitorId).toBe('monitor-001');
    expect(Array.isArray(result.points)).toBe(true);
    expect(result.points[0].minSslDays).toBe(45);
  });

  it('should throw NotFoundException when monitor is not found', async () => {
    const ds = makeDataSource(null);
    const chSvc = makeClickHouseService([]) as any;
    handler = new GetUptimeMonitorSSLTrendHandler(ds as any, chSvc);

    await expect(
      handler.execute({ tenantContext: makeTenantCtx(), monitorId: 'missing', hours: 24 } as any),
    ).rejects.toThrow(NotFoundException);
  });
});

// --------------------------------------------------------------------------
describe('GetUptimeSSLSummaryHandler', () => {
  let handler: GetUptimeSSLSummaryHandler;

  beforeEach(() => {
    jest.clearAllMocks();
    const ds = makeDataSource();
    const chSvc = makeClickHouseService([
      { monitor_id: 'monitor-001', ssl_days: '120' },
      { monitor_id: 'monitor-002', ssl_days: '25' },  // near expiry
      { monitor_id: 'monitor-003', ssl_days: '365' },
    ]) as any;
    handler = new GetUptimeSSLSummaryHandler(ds as any, chSvc);
  });

  it('should return total count of monitors with SSL data', async () => {
    const result = await handler.execute({ tenantContext: makeTenantCtx() } as any);
    expect(result.total).toBe(3);
  });

  it('should count near-expiry monitors (< 30 days)', async () => {
    const result = await handler.execute({ tenantContext: makeTenantCtx() } as any);
    expect(result.nearExpiry).toBe(1); // only monitor-002 (25 days)
  });

  it('should return min and max SSL days', async () => {
    const result = await handler.execute({ tenantContext: makeTenantCtx() } as any);
    expect(result.minDays).toBe(25);
    expect(result.maxDays).toBe(365);
  });

  it('should return perMonitor breakdown with monitorId and days', async () => {
    const result = await handler.execute({ tenantContext: makeTenantCtx() } as any);
    expect(result.perMonitor).toHaveLength(3);
    expect(result.perMonitor[0]).toHaveProperty('monitorId');
    expect(result.perMonitor[0]).toHaveProperty('days');
    expect(typeof result.perMonitor[0].days).toBe('number');
  });

  it('should handle empty SSL data gracefully', async () => {
    const chSvc = makeClickHouseService([]) as any;
    const handler2 = new GetUptimeSSLSummaryHandler(makeDataSource() as any, chSvc);

    const result = await handler2.execute({ tenantContext: makeTenantCtx() } as any);

    expect(result.total).toBe(0);
    expect(result.nearExpiry).toBe(0);
    expect(result.minDays).toBe(0);
    expect(result.maxDays).toBe(0);
  });
});

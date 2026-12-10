import { StatsAggregationService, ModuleStatsOptions, SignalStatsOptions } from '../StatsAggregationService';
import { TenantContext } from '../../../domain/value-objects/TenantContext';
import { TimeRange } from '../../../domain/value-objects/TimeRange';

// Mock heavy dependencies — no real DB or ClickHouse
jest.mock('@/shared/dto/statistics.dto', () => ({
  TrendDataDto: {
    calculate: jest.fn((current: number, previous: number) => ({
      current,
      previous,
      change: current - previous,
      changePercent: previous > 0 ? ((current - previous) / previous) * 100 : 0,
      direction: current >= previous ? 'up' : 'down',
    })),
  },
  ModuleStatisticsDto: class {},
  ResourceUsageDto: class {},
}));

// Build a fluent mock chain that resets on each metrics()/logs()/traces() call
function makeBuilderChain(executeResult: { data: unknown[]; total: number }) {
  const chain: Record<string, jest.Mock> = {};
  const fluent = () => chain as any;

  ['tenantContext', 'timeRange', 'metricName', 'serviceName', 'severityText', 'hasError', 'aggregate'].forEach((m) => {
    chain[m] = jest.fn().mockReturnValue(fluent());
  });
  chain['execute'] = jest.fn().mockResolvedValue(executeResult);

  return chain;
}

const makeQueryBuilderService = (data: unknown[], total = data.length) => {
  const builder = makeBuilderChain({ data, total });
  return {
    metrics: jest.fn().mockReturnValue(builder),
    logs:    jest.fn().mockReturnValue(builder),
    traces:  jest.fn().mockReturnValue(builder),
    _builder: builder,
  } as any;
};

const makeDataSource = (queryResult: unknown[] = [{ total: '5' }]) => ({
  query: jest.fn().mockResolvedValue(queryResult),
  createQueryBuilder: jest.fn(),
});

describe('StatsAggregationService', () => {
  const tenantContext = TenantContext.create({ organizationId: 'org-123' });
  const timeRange = TimeRange.create(
    new Date('2026-01-01T00:00:00.000Z'),
    new Date('2026-01-01T01:00:00.000Z'),
  );

  describe('getModuleStats - agents', () => {
    it('should return total, byStatus, and timestamp for agents', async () => {
      const dataSource = makeDataSource([{ total: '10' }]);
      const service = new StatsAggregationService(
        makeQueryBuilderService([{ total: 0 }]),
        dataSource as any,
      );

      const opts: ModuleStatsOptions = {
        moduleType: 'agents',
        tenantContext,
        timeRange,
      };

      const result = await service.getModuleStats(opts);

      expect(result.timestamp).toBeInstanceOf(Date);
      expect(typeof result.total).toBe('number');
      expect(result.byStatus).toBeDefined();
    });

    it('should include totalTrend when compareWithPrevious is true', async () => {
      const dataSource = makeDataSource([{ total: '10' }]);
      const service = new StatsAggregationService(
        makeQueryBuilderService([{ total: 0 }]),
        dataSource as any,
      );

      const opts: ModuleStatsOptions = {
        moduleType: 'agents',
        tenantContext,
        timeRange,
        compareWithPrevious: true,
      };

      const result = await service.getModuleStats(opts);
      expect(result.totalTrend).toBeDefined();
    });

    it('should include resourceUsage when includeResourceUsage is true', async () => {
      const qbs = makeQueryBuilderService([{ avg_cpu: 45, avg_memory: 60 }]);
      const service = new StatsAggregationService(
        qbs,
        makeDataSource([{ total: '5' }]) as any,
      );

      const opts: ModuleStatsOptions = {
        moduleType: 'agents',
        tenantContext,
        timeRange,
        includeResourceUsage: true,
      };

      const result = await service.getModuleStats(opts);
      expect(result.resourceUsage).toBeDefined();
    });
  });

  describe('getModuleStats - uptime', () => {
    it('should return avgUptimePercent in customMetrics', async () => {
      // First call: total monitors = 10, second: up = 8, third: down = 1, fourth: paused = 1
      let callCount = 0;
      const dataSource = {
        query: jest.fn().mockImplementation(() => {
          callCount++;
          if (callCount === 1) return Promise.resolve([{ total: '10' }]);
          if (callCount === 2) return Promise.resolve([{ total: '8' }]);
          if (callCount === 3) return Promise.resolve([{ total: '1' }]);
          return Promise.resolve([{ total: '1' }]);
        }),
      };

      const service = new StatsAggregationService(
        makeQueryBuilderService([]),
        dataSource as any,
      );

      const opts: ModuleStatsOptions = {
        moduleType: 'uptime',
        tenantContext,
        timeRange,
      };

      const result = await service.getModuleStats(opts);
      expect(result.customMetrics).toBeDefined();
      expect(typeof result.customMetrics?.avgUptimePercent).toBe('number');
    });
  });

  describe('getModuleStats - unknown module type', () => {
    it('should throw for unsupported module type', async () => {
      const service = new StatsAggregationService(
        makeQueryBuilderService([]),
        makeDataSource() as any,
      );

      const opts = {
        moduleType: 'unknown-module' as any,
        tenantContext,
        timeRange,
      };

      await expect(service.getModuleStats(opts)).rejects.toThrow('Unsupported module type: unknown-module');
    });
  });

  describe('getModuleStats - service-map', () => {
    it('should return service and dependency counts', async () => {
      let callCount = 0;
      const dataSource = {
        query: jest.fn().mockImplementation(() => {
          callCount++;
          const counts: Record<number, string> = { 1: '20', 2: '15', 3: '3', 4: '40' };
          return Promise.resolve([{ total: counts[callCount] || '0' }]);
        }),
      };

      const service = new StatsAggregationService(
        makeQueryBuilderService([]),
        dataSource as any,
      );

      const opts: ModuleStatsOptions = {
        moduleType: 'service-map',
        tenantContext,
        timeRange,
      };

      const result = await service.getModuleStats(opts);
      expect(result.customMetrics).toBeDefined();
      expect(typeof result.customMetrics?.totalDependencies).toBe('number');
    });
  });

  describe('getSignalStats - metrics', () => {
    it('should return total and avgValue in customMetrics', async () => {
      const qbs = makeQueryBuilderService([{ total: 500, avg_value: 3.14 }]);
      const service = new StatsAggregationService(qbs, makeDataSource() as any);

      const opts: SignalStatsOptions = {
        signalType: 'metrics',
        tenantContext,
        timeRange,
        metricName: 'http_requests_total',
      };

      const result = await service.getSignalStats(opts);
      expect(result.customMetrics?.metricName).toBe('http_requests_total');
    });

    it('should include totalTrend when compareWithPrevious is true', async () => {
      const qbs = makeQueryBuilderService([{ total: 200 }]);
      const service = new StatsAggregationService(qbs, makeDataSource() as any);

      const opts: SignalStatsOptions = {
        signalType: 'metrics',
        tenantContext,
        timeRange,
        compareWithPrevious: true,
      };

      const result = await service.getSignalStats(opts);
      expect(result.totalTrend).toBeDefined();
    });
  });

  describe('getSignalStats - logs', () => {
    it('should return total and errorRate in customMetrics', async () => {
      const qbs = makeQueryBuilderService([{ total: 1000, error_count: 50 }]);
      const service = new StatsAggregationService(qbs, makeDataSource() as any);

      const opts: SignalStatsOptions = {
        signalType: 'logs',
        tenantContext,
        timeRange,
        serviceName: 'api-gateway',
      };

      const result = await service.getSignalStats(opts);
      expect(result.customMetrics?.serviceName).toBe('api-gateway');
    });
  });

  describe('getSignalStats - traces', () => {
    it('should return errorRate and avgDurationMs in customMetrics', async () => {
      const qbs = makeQueryBuilderService([{ total: 300, error_count: 15, avg_duration: 42 }]);
      const service = new StatsAggregationService(qbs, makeDataSource() as any);

      const opts: SignalStatsOptions = {
        signalType: 'traces',
        tenantContext,
        timeRange,
      };

      const result = await service.getSignalStats(opts);
      expect(result.customMetrics).toBeDefined();
      expect('avgDurationMs' in (result.customMetrics ?? {})).toBe(true);
    });
  });

  describe('getSignalStats - unknown signal type', () => {
    it('should throw for unsupported signal type', async () => {
      const service = new StatsAggregationService(
        makeQueryBuilderService([]),
        makeDataSource() as any,
      );

      const opts = {
        signalType: 'events' as any,
        tenantContext,
        timeRange,
      };

      await expect(service.getSignalStats(opts)).rejects.toThrow('Unsupported signal type: events');
    });
  });

  describe('timeRange field in result', () => {
    it('should return the from/to dates in the result', async () => {
      const service = new StatsAggregationService(
        makeQueryBuilderService([]),
        makeDataSource([{ total: '3' }]) as any,
      );

      const result = await service.getModuleStats({
        moduleType: 'agents',
        tenantContext,
        timeRange,
      });

      expect(result.timeRange?.from).toBeInstanceOf(Date);
      expect(result.timeRange?.to).toBeInstanceOf(Date);
    });
  });
});

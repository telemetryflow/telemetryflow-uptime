import { Test, TestingModule } from '@nestjs/testing';
import { GetInstanceMetricsHandler, TimeSeriesPoint } from '../db-postgresql/application/handlers/GetInstanceMetrics.handler';
import { GetInstanceMetricsQuery } from '../db-postgresql/application/queries/GetInstanceMetrics.query';
import { POSTGRES_METRICS_REPOSITORY } from '../db-postgresql/domain/repositories';

describe('GetInstanceMetricsHandler', () => {
  let handler: GetInstanceMetricsHandler;
  let metricsRepo: {
    getTimeSeries: jest.Mock;
    insertBatch: jest.Mock;
    getLatestValues: jest.Mock;
  };

  const INSTANCE_ID = 'inst-001';
  const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

  const mockTimeSeriesData: TimeSeriesPoint[] = [
    {
      timestamp: '2026-04-29T10:00:00Z',
      metricName: 'pg_connections_active',
      value: 10,
      labels: { dbname: 'mydb' },
    },
    {
      timestamp: '2026-04-29T10:01:00Z',
      metricName: 'pg_connections_active',
      value: 12,
      labels: { dbname: 'mydb' },
    },
  ];

  beforeEach(async () => {
    metricsRepo = {
      getTimeSeries: jest.fn().mockResolvedValue(mockTimeSeriesData),
      insertBatch: jest.fn(),
      getLatestValues: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GetInstanceMetricsHandler,
        { provide: POSTGRES_METRICS_REPOSITORY, useValue: metricsRepo },
      ],
    }).compile();

    handler = module.get<GetInstanceMetricsHandler>(GetInstanceMetricsHandler);
  });

  // ---------------------------------------------------------------------------
  // Basic delegation to repository
  // ---------------------------------------------------------------------------

  describe('query delegation', () => {
    it('should delegate to metricsRepo.getTimeSeries with correct parameters', async () => {
      const from = new Date('2026-04-29T04:00:00Z');
      const to = new Date('2026-04-29T10:00:00Z');
      const query = new GetInstanceMetricsQuery(
        INSTANCE_ID,
        ORG_ID,
        ['pg_connections_active'],
        from,
        to,
      );

      const result = await handler.execute(query);

      expect(metricsRepo.getTimeSeries).toHaveBeenCalledWith({
        instanceId: INSTANCE_ID,
        organizationId: ORG_ID,
        metricNames: ['pg_connections_active'],
        startTime: from,
        endTime: to,
        stepSeconds: undefined,
      });
      expect(result).toEqual(mockTimeSeriesData);
    });

    it('should pass step parameter when provided', async () => {
      const from = new Date('2026-04-29T00:00:00Z');
      const to = new Date('2026-04-29T10:00:00Z');
      const query = new GetInstanceMetricsQuery(
        INSTANCE_ID,
        ORG_ID,
        ['pg_buffers_hit_ratio'],
        from,
        to,
        60, // step
      );

      await handler.execute(query);

      expect(metricsRepo.getTimeSeries).toHaveBeenCalledWith(
        expect.objectContaining({
          stepSeconds: 60,
        }),
      );
    });
  });

  // ---------------------------------------------------------------------------
  // MV routing (tested through the repository delegation)
  // ---------------------------------------------------------------------------

  describe('MV routing via repository parameters', () => {
    it('should pass <=6h range parameters for raw table resolution', async () => {
      const from = new Date('2026-04-29T04:00:00Z');
      const to = new Date('2026-04-29T10:00:00Z'); // 6h range
      const query = new GetInstanceMetricsQuery(
        INSTANCE_ID,
        ORG_ID,
        ['pg_connections_active'],
        from,
        to,
        60,
      );

      await handler.execute(query);

      // The handler delegates to the repository, which uses ClickHouseQueryBuilder
      // to resolve the MV. Here we verify the time range is passed correctly.
      const callArgs = metricsRepo.getTimeSeries.mock.calls[0][0];
      expect(callArgs.startTime).toEqual(from);
      expect(callArgs.endTime).toEqual(to);
      expect(callArgs.stepSeconds).toBe(60);
    });

    it('should pass <=48h range parameters for 1m MV rollup', async () => {
      const from = new Date('2026-04-27T10:00:00Z');
      const to = new Date('2026-04-29T10:00:00Z'); // 48h range
      const query = new GetInstanceMetricsQuery(
        INSTANCE_ID,
        ORG_ID,
        ['pg_connections_active'],
        from,
        to,
        300,
      );

      await handler.execute(query);

      const callArgs = metricsRepo.getTimeSeries.mock.calls[0][0];
      const rangeMs = callArgs.endTime.getTime() - callArgs.startTime.getTime();
      expect(rangeMs).toBeLessThanOrEqual(48 * 60 * 60 * 1000);
    });

    it('should pass <=30d range parameters for 1h MV rollup', async () => {
      const from = new Date('2026-03-30T10:00:00Z');
      const to = new Date('2026-04-29T10:00:00Z'); // 30d range
      const query = new GetInstanceMetricsQuery(
        INSTANCE_ID,
        ORG_ID,
        ['pg_connections_active'],
        from,
        to,
        3600,
      );

      await handler.execute(query);

      const callArgs = metricsRepo.getTimeSeries.mock.calls[0][0];
      const rangeMs = callArgs.endTime.getTime() - callArgs.startTime.getTime();
      expect(rangeMs).toBeLessThanOrEqual(30 * 24 * 60 * 60 * 1000);
    });

    it('should pass >30d range parameters for 1d MV rollup', async () => {
      const from = new Date('2026-02-01T00:00:00Z');
      const to = new Date('2026-04-29T00:00:00Z'); // >30d range
      const query = new GetInstanceMetricsQuery(
        INSTANCE_ID,
        ORG_ID,
        ['pg_connections_active'],
        from,
        to,
        86400,
      );

      await handler.execute(query);

      const callArgs = metricsRepo.getTimeSeries.mock.calls[0][0];
      const rangeMs = callArgs.endTime.getTime() - callArgs.startTime.getTime();
      expect(rangeMs).toBeGreaterThan(30 * 24 * 60 * 60 * 1000);
    });
  });

  // ---------------------------------------------------------------------------
  // Metric filtering
  // ---------------------------------------------------------------------------

  describe('metric filtering', () => {
    it('should pass metricNames array to repository for filtering', async () => {
      const from = new Date('2026-04-29T00:00:00Z');
      const to = new Date('2026-04-29T10:00:00Z');
      const metricNames = [
        'pg_connections_active',
        'pg_buffers_hit_ratio',
        'pg_xid_age_pct',
      ];
      const query = new GetInstanceMetricsQuery(
        INSTANCE_ID,
        ORG_ID,
        metricNames,
        from,
        to,
      );

      await handler.execute(query);

      const callArgs = metricsRepo.getTimeSeries.mock.calls[0][0];
      expect(callArgs.metricNames).toEqual(metricNames);
    });

    it('should pass single metric name in array', async () => {
      const from = new Date('2026-04-29T00:00:00Z');
      const to = new Date('2026-04-29T10:00:00Z');
      const query = new GetInstanceMetricsQuery(
        INSTANCE_ID,
        ORG_ID,
        ['pg_replication_lag_seconds'],
        from,
        to,
      );

      await handler.execute(query);

      const callArgs = metricsRepo.getTimeSeries.mock.calls[0][0];
      expect(callArgs.metricNames).toEqual(['pg_replication_lag_seconds']);
    });
  });

  // ---------------------------------------------------------------------------
  // Timezone handling
  // ---------------------------------------------------------------------------

  describe('timezone handling', () => {
    it('should accept timezone parameter in query constructor', async () => {
      const from = new Date('2026-04-29T00:00:00Z');
      const to = new Date('2026-04-29T10:00:00Z');
      const query = new GetInstanceMetricsQuery(
        INSTANCE_ID,
        ORG_ID,
        ['pg_connections_active'],
        from,
        to,
        60,
        'America/New_York',
      );

      // The handler passes query.step to stepSeconds; timezone is stored on the query
      // but the current handler delegates everything to the repo's getTimeSeries
      await handler.execute(query);

      expect(metricsRepo.getTimeSeries).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // Return value
  // ---------------------------------------------------------------------------

  describe('return value', () => {
    it('should return time series points from the repository', async () => {
      const from = new Date('2026-04-29T00:00:00Z');
      const to = new Date('2026-04-29T10:00:00Z');
      const query = new GetInstanceMetricsQuery(
        INSTANCE_ID,
        ORG_ID,
        ['pg_connections_active'],
        from,
        to,
      );

      const result = await handler.execute(query);

      expect(result).toHaveLength(2);
      expect(result[0].metricName).toBe('pg_connections_active');
      expect(result[0].value).toBe(10);
    });

    it('should return empty array when no metrics found', async () => {
      metricsRepo.getTimeSeries.mockResolvedValue([]);

      const from = new Date('2026-04-29T00:00:00Z');
      const to = new Date('2026-04-29T10:00:00Z');
      const query = new GetInstanceMetricsQuery(
        INSTANCE_ID,
        ORG_ID,
        ['nonexistent_metric'],
        from,
        to,
      );

      const result = await handler.execute(query);

      expect(result).toEqual([]);
    });
  });
});

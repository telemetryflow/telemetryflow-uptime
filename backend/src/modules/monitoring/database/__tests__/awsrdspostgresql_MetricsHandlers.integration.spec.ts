import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus, CqrsModule } from '@nestjs/cqrs';
import { GetMetricsQuery } from '../db-aws-rds-postgresql/application/queries/get-metrics.query';
import { GetQueriesQuery } from '../db-aws-rds-postgresql/application/queries/get-queries.query';
import { GetSlowQueriesQuery } from '../db-aws-rds-postgresql/application/queries/get-slow-queries.query';
import { GetEventsQuery } from '../db-aws-rds-postgresql/application/queries/get-events.query';
import { GetPerformanceInsightsQuery } from '../db-aws-rds-postgresql/application/queries/get-performance-insights.query';
import { IngestCloudwatchMetricsCommand } from '../db-aws-rds-postgresql/application/commands/ingest-cloudwatch-metrics.command';
import { IngestEnhancedMonitoringCommand } from '../db-aws-rds-postgresql/application/commands/ingest-enhanced-monitoring.command';
import { IngestPerformanceInsightsCommand } from '../db-aws-rds-postgresql/application/commands/ingest-performance-insights.command';
import { IngestRdsEventsCommand } from '../db-aws-rds-postgresql/application/commands/ingest-rds-events.command';

describe('Metrics CQRS Handlers (Integration)', () => {
  let commandBus: CommandBus;
  let queryBus: QueryBus;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [CqrsModule],
      providers: [],
    }).compile();

    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);

    jest.clearAllMocks();
  });

  it('should have CommandBus and QueryBus defined', () => {
    expect(commandBus).toBeDefined();
    expect(queryBus).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // GetMetricsQuery
  // ---------------------------------------------------------------------------

  describe('GetMetricsQuery', () => {
    it('should construct with metric names and time range', () => {
      const query = new GetMetricsQuery(
        'inst-001',
        'a0000000-0000-0000-0000-000000000001',
        ['CPUUtilization', 'DatabaseConnections'],
        new Date('2026-01-01T00:00:00Z'),
        new Date('2026-01-01T01:00:00Z'),
        '1m',
        'cloudwatch',
      );

      expect(query.instanceId).toBe('inst-001');
      expect(query.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(query.metricNames).toEqual(['CPUUtilization', 'DatabaseConnections']);
      expect(query.step).toBe('1m');
      expect(query.source).toBe('cloudwatch');
    });

    it('should construct with default step and source', () => {
      const query = new GetMetricsQuery(
        'inst-001',
        'a0000000-0000-0000-0000-000000000001',
        [],
        new Date(),
        new Date(),
      );

      expect(query.step).toBe('1m');
      expect(query.source).toBeUndefined();
    });
  });

  // ---------------------------------------------------------------------------
  // GetQueriesQuery
  // ---------------------------------------------------------------------------

  describe('GetQueriesQuery', () => {
    it('should construct with pagination and filters', () => {
      const query = new GetQueriesQuery(
        'inst-001',
        'a0000000-0000-0000-0000-000000000001',
        1,
        20,
        'total_latency_ms',
        'desc',
        new Date('2026-01-01T00:00:00Z'),
        new Date('2026-01-01T23:59:59Z'),
        100,
        'app_db',
        'api_service',
      );

      expect(query.instanceId).toBe('inst-001');
      expect(query.sortBy).toBe('total_latency_ms');
      expect(query.sortOrder).toBe('desc');
      expect(query.minLatencyMs).toBe(100);
      expect(query.databaseName).toBe('app_db');
      expect(query.user).toBe('api_service');
    });
  });

  // ---------------------------------------------------------------------------
  // GetSlowQueriesQuery
  // ---------------------------------------------------------------------------

  describe('GetSlowQueriesQuery', () => {
    it('should construct with time range and latency threshold', () => {
      const query = new GetSlowQueriesQuery(
        'inst-001',
        'a0000000-0000-0000-0000-000000000001',
        new Date('2026-01-01T00:00:00Z'),
        new Date('2026-01-01T23:59:59Z'),
        1000,
        'app_db',
        undefined,
        undefined,
        1,
        20,
      );

      expect(query.instanceId).toBe('inst-001');
      expect(query.minQueryTimeMs).toBe(1000);
    });
  });

  // ---------------------------------------------------------------------------
  // GetEventsQuery
  // ---------------------------------------------------------------------------

  describe('GetEventsQuery', () => {
    it('should construct with event category filter', () => {
      const query = new GetEventsQuery(
        'inst-001',
        'a0000000-0000-0000-0000-000000000001',
        'backup',
        new Date('2026-01-01T00:00:00Z'),
        new Date('2026-01-01T23:59:59Z'),
        1,
        20,
      );

      expect(query.instanceId).toBe('inst-001');
      expect(query.eventCategory).toBe('backup');
    });
  });

  // ---------------------------------------------------------------------------
  // GetPerformanceInsightsQuery
  // ---------------------------------------------------------------------------

  describe('GetPerformanceInsightsQuery', () => {
    it('should construct with dimension group', () => {
      const query = new GetPerformanceInsightsQuery(
        'inst-001',
        'a0000000-0000-0000-0000-000000000001',
        new Date('2026-01-01T00:00:00Z'),
        new Date('2026-01-01T01:00:00Z'),
        'db.wait_event_type',
      );

      expect(query.instanceId).toBe('inst-001');
      expect(query.dimensionGroup).toBe('db.wait_event_type');
    });
  });

  // ---------------------------------------------------------------------------
  // Ingest Commands
  // ---------------------------------------------------------------------------

  describe('IngestCloudwatchMetricsCommand', () => {
    it('should construct with metric data', () => {
      const command = new IngestCloudwatchMetricsCommand(
        'inst-001',
        'a0000000-0000-0000-0000-000000000001',
        new Date('2026-01-01T00:00:00Z'),
        new Date('2026-01-01T01:00:00Z'),
      );

      expect(command.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(command.instanceId).toBe('inst-001');
    });
  });

  describe('IngestEnhancedMonitoringCommand', () => {
    it('should construct with EM payload', () => {
      const command = new IngestEnhancedMonitoringCommand(
        'inst-001',
        'a0000000-0000-0000-0000-000000000001',
      );

      expect(command.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(command.instanceId).toBe('inst-001');
    });
  });

  describe('IngestPerformanceInsightsCommand', () => {
    it('should construct with PI data', () => {
      const command = new IngestPerformanceInsightsCommand(
        'inst-001',
        'a0000000-0000-0000-0000-000000000001',
      );

      expect(command.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(command.instanceId).toBe('inst-001');
    });
  });

  describe('IngestRdsEventsCommand', () => {
    it('should construct with event data', () => {
      const command = new IngestRdsEventsCommand(
        'inst-001',
        'a0000000-0000-0000-0000-000000000001',
        new Date('2026-01-01T00:00:00Z'),
        new Date('2026-01-01T01:00:00Z'),
      );

      expect(command.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(command.instanceId).toBe('inst-001');
    });
  });
});

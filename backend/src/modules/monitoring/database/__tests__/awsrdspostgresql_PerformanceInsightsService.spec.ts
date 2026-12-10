import { Test, TestingModule } from '@nestjs/testing';
import {
  PerformanceInsightsService,
  POSTGRESQL_DIMENSIONS,
  POSTGRESQL_WAIT_EVENTS,
  DEFAULT_PI_METRICS,
} from '../db-aws-rds-postgresql/infrastructure/aws/performance-insights.service';
import { AwsClientFactory } from '../db-aws-rds-postgresql/infrastructure/aws/aws-client.factory';
import { RateLimiterService } from '../db-aws-rds-postgresql/infrastructure/aws/rate-limiter.service';

describe('PerformanceInsightsService', () => {
  let service: PerformanceInsightsService;
  let clientFactory: jest.Mocked<AwsClientFactory>;
  let rateLimiter: jest.Mocked<RateLimiterService>;

  const mockCredentialConfig = {
    region: 'us-east-1',
    accessKeyId: '***REDACTED-AWS-KEY***',
    secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  };

  const mockPIClient = {
    send: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PerformanceInsightsService,
        {
          provide: AwsClientFactory,
          useValue: {
            getPIClient: jest.fn().mockResolvedValue(mockPIClient),
          },
        },
        {
          provide: RateLimiterService,
          useValue: {
            acquireToken: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get(PerformanceInsightsService);
    clientFactory = module.get(AwsClientFactory);
    rateLimiter = module.get(RateLimiterService);

    mockPIClient.send.mockReset();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // Dimension constants
  // ---------------------------------------------------------------------------

  describe('PostgreSQL dimensions', () => {
    it('should define all required PI dimensions', () => {
      expect(POSTGRESQL_DIMENSIONS.SQL).toBe('db.sql');
      expect(POSTGRESQL_DIMENSIONS.USER).toBe('db.user');
      expect(POSTGRESQL_DIMENSIONS.HOST).toBe('db.host');
      expect(POSTGRESQL_DIMENSIONS.DATABASE).toBe('db.database');
      expect(POSTGRESQL_DIMENSIONS.WAIT_EVENT_TYPE).toBe('db.wait_event_type');
      expect(POSTGRESQL_DIMENSIONS.WAIT_EVENT).toBe('db.wait_event');
    });

    it('should define all PostgreSQL wait event categories', () => {
      expect(POSTGRESQL_WAIT_EVENTS.CPU).toBe('CPU');
      expect(POSTGRESQL_WAIT_EVENTS.IO).toBe('IO');
      expect(POSTGRESQL_WAIT_EVENTS.LOCK).toBe('Lock');
      expect(POSTGRESQL_WAIT_EVENTS.LWLock).toBe('LWLock');
      expect(POSTGRESQL_WAIT_EVENTS.BUFFER_PIN).toBe('BufferPin');
      expect(POSTGRESQL_WAIT_EVENTS.ACTIVITY).toBe('Activity');
      expect(POSTGRESQL_WAIT_EVENTS.CLIENT).toBe('Client');
      expect(POSTGRESQL_WAIT_EVENTS.EXTENSION).toBe('Extension');
    });
  });

  describe('Default PI metrics', () => {
    it('should have 6 default metric queries', () => {
      expect(DEFAULT_PI_METRICS).toHaveLength(6);
    });

    it('should all use db.load.avg or db.Transactions.avg', () => {
      for (const query of DEFAULT_PI_METRICS) {
        expect(['db.load.avg', 'db.Transactions.avg']).toContain(query.metric);
      }
    });
  });

  // ---------------------------------------------------------------------------
  // getResourceMetrics
  // ---------------------------------------------------------------------------

  describe('getResourceMetrics()', () => {
    it('should call PI with correct parameters', async () => {
      mockPIClient.send.mockResolvedValue({
        MetricList: [],
      });

      const startTime = new Date('2026-01-01T00:00:00Z');
      const endTime = new Date('2026-01-01T01:00:00Z');
      const resourceArn = 'arn:aws:rds:us-east-1:123456789012:db:my-instance';
      const queries = [{ metric: 'db.load.avg' }];

      await service.getResourceMetrics(mockCredentialConfig, resourceArn, queries, startTime, endTime);

      expect(rateLimiter.acquireToken).toHaveBeenCalled();
      expect(clientFactory.getPIClient).toHaveBeenCalledWith(mockCredentialConfig);
      expect(mockPIClient.send).toHaveBeenCalled();
    });

    it('should parse metric results correctly', async () => {
      mockPIClient.send.mockResolvedValue({
        MetricList: [
          {
            Key: { Metric: 'metric=db.load.avg,group_by=db.wait_event_type' },
            DataPoints: [
              { Timestamp: new Date('2026-01-01T00:00:00Z'), Value: 2.5 },
              { Timestamp: new Date('2026-01-01T00:01:00Z'), Value: 3.0 },
            ],
          },
        ],
      });

      const startTime = new Date('2026-01-01T00:00:00Z');
      const endTime = new Date('2026-01-01T01:00:00Z');
      const resourceArn = 'arn:aws:rds:us-east-1:123456789012:db:my-instance';
      const queries = [{ metric: 'db.load.avg', groupBy: 'db.wait_event_type' }];

      const results = await service.getResourceMetrics(mockCredentialConfig, resourceArn, queries, startTime, endTime);

      expect(results).toHaveLength(1);
      expect(results[0].metricName).toBe('db.load.avg');
      expect(results[0].dimensionGroup).toBe('db.wait_event_type');
      expect(results[0].dataPoints).toHaveLength(2);
    });

    it('should throw on PI service errors', async () => {
      mockPIClient.send.mockRejectedValue(new Error('ServiceUnavailable'));

      const startTime = new Date('2026-01-01T00:00:00Z');
      const endTime = new Date('2026-01-01T01:00:00Z');
      const resourceArn = 'arn:aws:rds:us-east-1:123456789012:db:my-instance';
      const queries = [{ metric: 'db.load.avg' }];

      await expect(
        service.getResourceMetrics(mockCredentialConfig, resourceArn, queries, startTime, endTime),
      ).rejects.toThrow('ServiceUnavailable');
    });
  });

  // ---------------------------------------------------------------------------
  // getWaitEvents
  // ---------------------------------------------------------------------------

  describe('getWaitEvents()', () => {
    it('should calculate percentage distribution', async () => {
      mockPIClient.send.mockResolvedValue({
        Keys: [
          { Total: 60, Dimensions: { 'db.wait_event_type': 'CPU', 'db.wait_event': 'CPU' } },
          { Total: 40, Dimensions: { 'db.wait_event_type': 'IO', 'db.wait_event': 'DataFileRead' } },
        ],
      });

      const startTime = new Date('2026-01-01T00:00:00Z');
      const endTime = new Date('2026-01-01T01:00:00Z');
      const resourceArn = 'arn:aws:rds:us-east-1:123456789012:db:my-instance';

      const results = await service.getWaitEvents(mockCredentialConfig, resourceArn, startTime, endTime);

      expect(results).toHaveLength(2);
      expect(results[0].percentage).toBeCloseTo(60);
      expect(results[1].percentage).toBeCloseTo(40);
    });
  });

  // ---------------------------------------------------------------------------
  // getTopQueries
  // ---------------------------------------------------------------------------

  describe('getTopQueries()', () => {
    it('should return top queries by load', async () => {
      mockPIClient.send.mockResolvedValue({
        Keys: [
          {
            Dimension: 'SELECT * FROM users WHERE id = $1',
            Total: 15.5,
            Dimensions: { 'db.user': 'api_service' },
          },
          {
            Dimension: 'INSERT INTO orders ...',
            Total: 8.2,
            Dimensions: { 'db.user': 'order_service' },
          },
        ],
      });

      const startTime = new Date('2026-01-01T00:00:00Z');
      const endTime = new Date('2026-01-01T01:00:00Z');
      const resourceArn = 'arn:aws:rds:us-east-1:123456789012:db:my-instance';

      const results = await service.getTopQueries(mockCredentialConfig, resourceArn, startTime, endTime, 10);

      expect(results).toHaveLength(2);
      expect(results[0].totalLoad).toBe(15.5);
      expect(results[0].dbUser).toBe('api_service');
    });
  });

  // ---------------------------------------------------------------------------
  // getDimensionKeyDetails
  // ---------------------------------------------------------------------------

  describe('getDimensionKeyDetails()', () => {
    it('should return empty object on error', async () => {
      mockPIClient.send.mockRejectedValue(new Error('Not found'));

      const resourceArn = 'arn:aws:rds:us-east-1:123456789012:db:my-instance';
      const result = await service.getDimensionKeyDetails(
        mockCredentialConfig, resourceArn, 'db.sql', 'digest-123', ['db.sql.full_query'],
      );

      expect(result).toEqual({});
    });
  });
});

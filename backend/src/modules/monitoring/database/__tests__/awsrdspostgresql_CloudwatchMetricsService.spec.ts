import { Test, TestingModule } from '@nestjs/testing';
import { CloudWatchMetricsService, ALL_RDS_POSTGRESQL_METRICS } from '../db-aws-rds-postgresql/infrastructure/aws/cloudwatch-metrics.service';
import { AwsClientFactory } from '../db-aws-rds-postgresql/infrastructure/aws/aws-client.factory';
import { RateLimiterService } from '../db-aws-rds-postgresql/infrastructure/aws/rate-limiter.service';

describe('CloudWatchMetricsService', () => {
  let service: CloudWatchMetricsService;
  let clientFactory: jest.Mocked<AwsClientFactory>;
  let rateLimiter: jest.Mocked<RateLimiterService>;

  const mockCredentialConfig = {
    region: 'us-east-1',
    accessKeyId: '***REDACTED-AWS-KEY***',
    secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  };

  const mockCloudWatchClient = {
    send: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CloudWatchMetricsService,
        {
          provide: AwsClientFactory,
          useValue: {
            getCloudWatchClient: jest.fn().mockResolvedValue(mockCloudWatchClient),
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

    service = module.get(CloudWatchMetricsService);
    clientFactory = module.get(AwsClientFactory);
    rateLimiter = module.get(RateLimiterService);

    mockCloudWatchClient.send.mockReset();
  });

  // ---------------------------------------------------------------------------
  // Service instantiation
  // ---------------------------------------------------------------------------

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // Metric definitions
  // ---------------------------------------------------------------------------

  describe('Metric definitions', () => {
    it('should have 23 total metrics defined', () => {
      expect(ALL_RDS_POSTGRESQL_METRICS).toHaveLength(23);
    });

    it('should include standard RDS metrics (CPUUtilization, DatabaseConnections)', () => {
      const names = ALL_RDS_POSTGRESQL_METRICS.map((m) => m.metricName);
      expect(names).toContain('CPUUtilization');
      expect(names).toContain('DatabaseConnections');
      expect(names).toContain('FreeableMemory');
      expect(names).toContain('FreeStorageSpace');
      expect(names).toContain('ReadIOPS');
      expect(names).toContain('WriteIOPS');
      expect(names).toContain('ReadLatency');
      expect(names).toContain('WriteLatency');
      expect(names).toContain('DiskQueueDepth');
      expect(names).toContain('SwapUsage');
      expect(names).toContain('BurstBalance');
    });

    it('should include PostgreSQL-specific metrics', () => {
      const names = ALL_RDS_POSTGRESQL_METRICS.map((m) => m.metricName);
      expect(names).toContain('MaximumUsedTransactionIDs');
      expect(names).toContain('TransactionLogsDiskUsage');
      expect(names).toContain('ActiveTransactions');
      expect(names).toContain('CommitLatency');
      expect(names).toContain('LoginFailures');
    });

    it('should include replica metrics', () => {
      const names = ALL_RDS_POSTGRESQL_METRICS.map((m) => m.metricName);
      expect(names).toContain('ReplicaLag');
      expect(names).toContain('OldestReplicationSlotLag');
    });

    it('should include Multi-AZ metric', () => {
      const names = ALL_RDS_POSTGRESQL_METRICS.map((m) => m.metricName);
      expect(names).toContain('MultiAZStandbyReady');
    });
  });

  // ---------------------------------------------------------------------------
  // Static methods
  // ---------------------------------------------------------------------------

  describe('getAllMetricNames()', () => {
    it('should return 23 metric names', () => {
      const names = CloudWatchMetricsService.getAllMetricNames();
      expect(names).toHaveLength(23);
    });

    it('should return strings only', () => {
      const names = CloudWatchMetricsService.getAllMetricNames();
      for (const name of names) {
        expect(typeof name).toBe('string');
        expect(name.length).toBeGreaterThan(0);
      }
    });
  });

  describe('getMetricsByCategory()', () => {
    it('should return 4 categories', () => {
      const categories = CloudWatchMetricsService.getMetricsByCategory();
      expect(categories).toHaveProperty('standard');
      expect(categories).toHaveProperty('postgresql');
      expect(categories).toHaveProperty('replica');
      expect(categories).toHaveProperty('multiAZ');
    });

    it('should have 15 standard metrics', () => {
      const { standard } = CloudWatchMetricsService.getMetricsByCategory();
      expect(standard).toHaveLength(15);
    });

    it('should have 5 PostgreSQL-specific metrics', () => {
      const { postgresql } = CloudWatchMetricsService.getMetricsByCategory();
      expect(postgresql).toHaveLength(5);
    });

    it('should have 2 replica metrics', () => {
      const { replica } = CloudWatchMetricsService.getMetricsByCategory();
      expect(replica).toHaveLength(2);
    });

    it('should have 1 Multi-AZ metric', () => {
      const { multiAZ } = CloudWatchMetricsService.getMetricsByCategory();
      expect(multiAZ).toHaveLength(1);
    });
  });

  // ---------------------------------------------------------------------------
  // fetchAllMetrics
  // ---------------------------------------------------------------------------

  describe('fetchAllMetrics()', () => {
    it('should call CloudWatch with correct parameters', async () => {
      mockCloudWatchClient.send.mockResolvedValue({
        MetricDataResults: [],
      });

      const startTime = new Date('2026-01-01T00:00:00Z');
      const endTime = new Date('2026-01-01T01:00:00Z');

      await service.fetchAllMetrics(mockCredentialConfig, 'my-instance', startTime, endTime);

      expect(rateLimiter.acquireToken).toHaveBeenCalled();
      expect(clientFactory.getCloudWatchClient).toHaveBeenCalledWith(mockCredentialConfig);
      expect(mockCloudWatchClient.send).toHaveBeenCalled();
    });
  });

  // ---------------------------------------------------------------------------
  // Error handling
  // ---------------------------------------------------------------------------

  describe('Error handling', () => {
    it('should retry on throttling errors', async () => {
      const throttlingError = new Error('Rate exceeded');
      throttlingError.name = 'Throttling';

      mockCloudWatchClient.send
        .mockRejectedValueOnce(throttlingError)
        .mockRejectedValueOnce(throttlingError)
        .mockResolvedValueOnce({ MetricDataResults: [] });

      const startTime = new Date('2026-01-01T00:00:00Z');
      const endTime = new Date('2026-01-01T01:00:00Z');

      // Use jest.useFakeTimers to speed up retries
      jest.useFakeTimers();
      const promise = service.fetchAllMetrics(mockCredentialConfig, 'my-instance', startTime, endTime);

      // Fast-forward through retry delays
      await jest.advanceTimersByTimeAsync(10000);
      await promise;

      expect(mockCloudWatchClient.send).toHaveBeenCalledTimes(3);
      jest.useRealTimers();
    });
  });
});

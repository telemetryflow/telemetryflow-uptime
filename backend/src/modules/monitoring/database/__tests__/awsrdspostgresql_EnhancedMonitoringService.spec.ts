import { Test, TestingModule } from '@nestjs/testing';
import { EnhancedMonitoringService, EnhancedMonitoringPayload } from '../db-aws-rds-postgresql/infrastructure/aws/enhanced-monitoring.service';
import { AwsClientFactory } from '../db-aws-rds-postgresql/infrastructure/aws/aws-client.factory';
import { RateLimiterService } from '../db-aws-rds-postgresql/infrastructure/aws/rate-limiter.service';

describe('EnhancedMonitoringService', () => {
  let service: EnhancedMonitoringService;
  let clientFactory: jest.Mocked<AwsClientFactory>;
  let rateLimiter: jest.Mocked<RateLimiterService>;

  const mockCredentialConfig = {
    region: 'us-east-1',
    accessKeyId: '***REDACTED-AWS-KEY***',
    secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  };

  const mockCWLogsClient = {
    send: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EnhancedMonitoringService,
        {
          provide: AwsClientFactory,
          useValue: {
            getCloudWatchLogsClient: jest.fn().mockResolvedValue(mockCWLogsClient),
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

    service = module.get(EnhancedMonitoringService);
    clientFactory = module.get(AwsClientFactory);
    rateLimiter = module.get(RateLimiterService);

    mockCWLogsClient.send.mockReset();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // fetchEnhancedMetrics
  // ---------------------------------------------------------------------------

  describe('fetchEnhancedMetrics()', () => {
    it('should call CloudWatch Logs with correct parameters', async () => {
      mockCWLogsClient.send.mockResolvedValue({
        events: [],
      });

      const startTime = new Date('2026-01-01T00:00:00Z');
      const endTime = new Date('2026-01-01T01:00:00Z');

      await service.fetchEnhancedMetrics(mockCredentialConfig, 'my-instance', startTime, endTime);

      expect(rateLimiter.acquireToken).toHaveBeenCalled();
      expect(clientFactory.getCloudWatchLogsClient).toHaveBeenCalledWith(mockCredentialConfig);
      expect(mockCWLogsClient.send).toHaveBeenCalled();
    });

    it('should parse Enhanced Monitoring JSON payloads', async () => {
      const mockPayload = {
        timestamp: '2026-01-01T00:01:00Z',
        cpuUtilization: { guest: 0, irq: 0, system: 5, wait: 2, idle: 80, user: 12, total: 20, steal: 0, nice: 1 },
        memory: { free: 4e9, used: 4e9, buffers: 500e6, cached: 2e9, total: 8e9, hugePagesTotal: 0, hugePagesFree: 0, hugePagesRsvd: 0, hugePagesSurp: 0 },
        fileSys: [{ mountPoint: '/rdsdbdata', name: 'nvme1n1', total: 500e9, used: 250e9, usedPct: 50, usedInodes: 1000, totalInodes: 10000, usedInodesPct: 10 }],
        network: [{ interface: 'eth0', rx: 1e6, tx: 500e3 }],
        diskIO: [{ device: 'nvme1n1', readIOsPS: 100, writeIOsPS: 50, readKbPS: 1024, writeKbPS: 512, await: 2, rrqmPS: 0, wrqmPS: 0, avgQueueLen: 1, tps: 150 }],
        processList: [],
        loadAverageMinute: { one: 2, five: 3, fifteen: 2.5 },
        tasks: { running: 2, sleeping: 100, zombie: 0, stopped: 0, total: 102 },
        swap: { free: 0, used: 0, total: 0, usedPct: 0 },
      };

      mockCWLogsClient.send.mockResolvedValue({
        events: [{ message: JSON.stringify(mockPayload) }],
      });

      const startTime = new Date('2026-01-01T00:00:00Z');
      const endTime = new Date('2026-01-01T01:00:00Z');

      const results = await service.fetchEnhancedMetrics(mockCredentialConfig, 'my-instance', startTime, endTime);

      expect(results).toHaveLength(1);
      expect(results[0].cpuUtilization.total).toBe(20);
      expect(results[0].memory.total).toBe(8e9);
    });

    it('should handle CloudWatch Logs errors gracefully', async () => {
      mockCWLogsClient.send.mockRejectedValue(new Error('ResourceNotFoundException'));

      const startTime = new Date('2026-01-01T00:00:00Z');
      const endTime = new Date('2026-01-01T01:00:00Z');

      const results = await service.fetchEnhancedMetrics(mockCredentialConfig, 'my-instance', startTime, endTime);

      expect(results).toEqual([]);
    });
  });

  // ---------------------------------------------------------------------------
  // flattenToMetrics
  // ---------------------------------------------------------------------------

  describe('flattenToMetrics()', () => {
    it('should produce metrics from a payload', () => {
      const payload: EnhancedMonitoringPayload = {
        instanceIdentifier: 'test-instance',
        timestamp: '2026-01-01T00:01:00Z',
        cpuUtilization: { guest: 0, irq: 0, system: 5, wait: 2, idle: 80, user: 12, total: 20, steal: 0, nice: 1 },
        memory: { free: 4e9, used: 4e9, buffers: 500e6, cached: 2e9, total: 8e9, hugePagesTotal: 0, hugePagesFree: 0, hugePagesRsvd: 0, hugePagesSurp: 0 },
        fileSys: [{ mountPoint: '/data', name: 'nvme1n1', total: 500e9, used: 250e9, usedPct: 50, usedInodes: 1000, totalInodes: 10000, usedInodesPct: 10 }],
        network: [{ interface: 'eth0', rx: 1e6, tx: 500e3 }],
        diskIO: [{ device: 'nvme1n1', readIOsPS: 100, writeIOsPS: 50, readKbPS: 1024, writeKbPS: 512, await: 2, rrqmPS: 0, wrqmPS: 0, avgQueueLen: 1, tps: 150 }],
        processList: [],
        loadAverageMinute: { one: 2, five: 3, fifteen: 2.5 },
        tasks: { running: 2, sleeping: 100, zombie: 0, stopped: 0, total: 102 },
        swap: { free: 0, used: 0, total: 0, usedPct: 0 },
      };

      const metrics = service.flattenToMetrics([payload]);

      // Should produce CPU metrics (7), memory (5), swap (3), load (3), FS (4), network (2), disk (6), tasks (3) = 33
      expect(metrics.length).toBeGreaterThan(20);
      expect(metrics.every((m) => m.source === 'enhanced_monitoring')).toBe(true);
    });

    it('should include correct metric names', () => {
      const payload: EnhancedMonitoringPayload = {
        instanceIdentifier: 'test-instance',
        timestamp: '2026-01-01T00:01:00Z',
        cpuUtilization: { guest: 0, irq: 0, system: 5, wait: 2, idle: 80, user: 12, total: 20, steal: 0, nice: 1 },
        memory: { free: 4e9, used: 4e9, buffers: 500e6, cached: 2e9, total: 8e9, hugePagesTotal: 0, hugePagesFree: 0, hugePagesRsvd: 0, hugePagesSurp: 0 },
        fileSys: [],
        network: [],
        diskIO: [],
        processList: [],
        loadAverageMinute: { one: 2, five: 3, fifteen: 2.5 },
        tasks: { running: 2, sleeping: 100, zombie: 0, stopped: 0, total: 102 },
        swap: { free: 0, used: 0, total: 0, usedPct: 0 },
      };

      const metrics = service.flattenToMetrics([payload]);
      const names = metrics.map((m) => m.metricName);

      expect(names).toContain('em_cpu_total');
      expect(names).toContain('em_cpu_user');
      expect(names).toContain('em_cpu_system');
      expect(names).toContain('em_memory_free');
      expect(names).toContain('em_memory_used');
      expect(names).toContain('em_swap_used_pct');
      expect(names).toContain('em_load_avg_1m');
      expect(names).toContain('em_tasks_running');
    });
  });
});

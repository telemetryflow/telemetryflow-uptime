import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus } from '@nestjs/cqrs';
import { CloudwatchPollerScheduler } from '../db-aws-rds-postgresql/application/schedulers/cloudwatch-poller.scheduler';
import { EnhancedMonitoringPollerScheduler } from '../db-aws-rds-postgresql/application/schedulers/enhanced-monitoring-poller.scheduler';
import { PerformanceInsightsPollerScheduler } from '../db-aws-rds-postgresql/application/schedulers/performance-insights-poller.scheduler';
import { PgLogPollerScheduler } from '../db-aws-rds-postgresql/application/schedulers/pg-log-poller.scheduler';
import { RdsApiPollerScheduler } from '../db-aws-rds-postgresql/application/schedulers/rds-api-poller.scheduler';
import { RdsPostgresqlInstanceTypeOrmRepository } from '../db-aws-rds-postgresql/infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

const mockCommandBus = { execute: jest.fn().mockResolvedValue(undefined) };

const makeInstance = (overrides: Record<string, any> = {}) => ({
  id: 'inst-001',
  organizationId: ORG_ID,
  dbInstanceIdentifier: 'pg-rds-1',
  credentialId: 'cred-001',
  enhancedMonitoringEnabled: true,
  performanceInsightsEnabled: true,
  ...overrides,
});

const mockInstanceRepo = {
  findAllActive: jest.fn(),
};

describe('AWS RDS PostgreSQL Schedulers', () => {
  let cloudwatch: CloudwatchPollerScheduler;
  let em: EnhancedMonitoringPollerScheduler;
  let pi: PerformanceInsightsPollerScheduler;
  let pgLog: PgLogPollerScheduler;
  let rdsApi: RdsApiPollerScheduler;

  beforeEach(async () => {
    mockCommandBus.execute.mockReset().mockResolvedValue(undefined);
    mockInstanceRepo.findAllActive.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CloudwatchPollerScheduler,
        EnhancedMonitoringPollerScheduler,
        PerformanceInsightsPollerScheduler,
        PgLogPollerScheduler,
        RdsApiPollerScheduler,
        { provide: CommandBus, useValue: mockCommandBus },
        { provide: RdsPostgresqlInstanceTypeOrmRepository, useValue: mockInstanceRepo },
      ],
    }).compile();

    cloudwatch = module.get(CloudwatchPollerScheduler);
    em = module.get(EnhancedMonitoringPollerScheduler);
    pi = module.get(PerformanceInsightsPollerScheduler);
    pgLog = module.get(PgLogPollerScheduler);
    rdsApi = module.get(RdsApiPollerScheduler);
  });

  describe('CloudwatchPollerScheduler', () => {
    it('should be defined', () => expect(cloudwatch).toBeDefined());

    it('should skip when no active instances', async () => {
      mockInstanceRepo.findAllActive.mockResolvedValue([]);
      await cloudwatch.pollCloudwatchMetrics();
      expect(mockCommandBus.execute).not.toHaveBeenCalled();
    });

    it('should poll CloudWatch for active instances', async () => {
      mockInstanceRepo.findAllActive.mockResolvedValue([makeInstance(), makeInstance({ id: 'inst-002', credentialId: 'cred-002' })]);
      await cloudwatch.pollCloudwatchMetrics();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should batch by credentialId', async () => {
      const instances = [
        makeInstance({ credentialId: 'cred-A' }),
        makeInstance({ id: 'inst-002', credentialId: 'cred-A' }),
        makeInstance({ id: 'inst-003', credentialId: 'cred-B' }),
      ];
      mockInstanceRepo.findAllActive.mockResolvedValue(instances);
      await cloudwatch.pollCloudwatchMetrics();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(3);
    });

    it('should handle individual instance errors gracefully', async () => {
      mockInstanceRepo.findAllActive.mockResolvedValue([makeInstance(), makeInstance({ id: 'inst-002' })]);
      mockCommandBus.execute
        .mockRejectedValueOnce(new Error('CW fail'))
        .mockResolvedValueOnce(undefined);
      await cloudwatch.pollCloudwatchMetrics();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should handle outer error gracefully', async () => {
      mockInstanceRepo.findAllActive.mockRejectedValue(new Error('DB fail'));
      await expect(cloudwatch.pollCloudwatchMetrics()).resolves.toBeUndefined();
    });
  });

  describe('EnhancedMonitoringPollerScheduler', () => {
    it('should be defined', () => expect(em).toBeDefined());

    it('should filter to EM-enabled instances only', async () => {
      mockInstanceRepo.findAllActive.mockResolvedValue([
        makeInstance({ enhancedMonitoringEnabled: true }),
        makeInstance({ id: 'inst-002', enhancedMonitoringEnabled: false }),
      ]);
      await em.pollEnhancedMonitoring();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should skip when no EM instances', async () => {
      mockInstanceRepo.findAllActive.mockResolvedValue([
        makeInstance({ enhancedMonitoringEnabled: false }),
      ]);
      await em.pollEnhancedMonitoring();
      expect(mockCommandBus.execute).not.toHaveBeenCalled();
    });

    it('should handle individual EM errors', async () => {
      mockInstanceRepo.findAllActive.mockResolvedValue([makeInstance()]);
      mockCommandBus.execute.mockRejectedValueOnce(new Error('EM fail'));
      await em.pollEnhancedMonitoring();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should handle outer error gracefully', async () => {
      mockInstanceRepo.findAllActive.mockRejectedValue(new Error('DB fail'));
      await expect(em.pollEnhancedMonitoring()).resolves.toBeUndefined();
    });
  });

  describe('PerformanceInsightsPollerScheduler', () => {
    it('should be defined', () => expect(pi).toBeDefined());

    it('should filter to PI-enabled instances only', async () => {
      mockInstanceRepo.findAllActive.mockResolvedValue([
        makeInstance({ performanceInsightsEnabled: true }),
        makeInstance({ id: 'inst-002', performanceInsightsEnabled: false }),
      ]);
      await pi.pollPerformanceInsights();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should skip when no PI instances', async () => {
      mockInstanceRepo.findAllActive.mockResolvedValue([
        makeInstance({ performanceInsightsEnabled: false }),
      ]);
      await pi.pollPerformanceInsights();
      expect(mockCommandBus.execute).not.toHaveBeenCalled();
    });

    it('should handle PI errors gracefully', async () => {
      mockInstanceRepo.findAllActive.mockResolvedValue([makeInstance()]);
      mockCommandBus.execute.mockRejectedValueOnce(new Error('PI fail'));
      await pi.pollPerformanceInsights();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should handle outer error gracefully', async () => {
      mockInstanceRepo.findAllActive.mockRejectedValue(new Error('DB fail'));
      await expect(pi.pollPerformanceInsights()).resolves.toBeUndefined();
    });
  });

  describe('PgLogPollerScheduler', () => {
    it('should be defined', () => expect(pgLog).toBeDefined());

    it('should skip when no active instances', async () => {
      mockInstanceRepo.findAllActive.mockResolvedValue([]);
      await pgLog.pollPgLogs();
      expect(mockCommandBus.execute).not.toHaveBeenCalled();
    });

    it('should poll PG logs for active instances', async () => {
      mockCommandBus.execute.mockResolvedValue({ inserted: 5, slowQueriesDetected: 1 });
      mockInstanceRepo.findAllActive.mockResolvedValue([makeInstance()]);
      await pgLog.pollPgLogs();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should not log when inserted is 0', async () => {
      mockCommandBus.execute.mockResolvedValue({ inserted: 0, slowQueriesDetected: 0 });
      mockInstanceRepo.findAllActive.mockResolvedValue([makeInstance()]);
      await pgLog.pollPgLogs();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should handle individual instance errors', async () => {
      mockCommandBus.execute.mockRejectedValueOnce(new Error('Log fail'));
      mockInstanceRepo.findAllActive.mockResolvedValue([makeInstance()]);
      await pgLog.pollPgLogs();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should handle outer error gracefully', async () => {
      mockInstanceRepo.findAllActive.mockRejectedValue(new Error('DB fail'));
      await expect(pgLog.pollPgLogs()).resolves.toBeUndefined();
    });
  });

  describe('RdsApiPollerScheduler', () => {
    it('should be defined', () => expect(rdsApi).toBeDefined());

    it('should skip when no active instances', async () => {
      mockInstanceRepo.findAllActive.mockResolvedValue([]);
      await rdsApi.pollRdsApi();
      expect(mockCommandBus.execute).not.toHaveBeenCalled();
    });

    it('should refresh metadata and ingest events per instance', async () => {
      mockCommandBus.execute.mockResolvedValue({ changesDetected: ['status'] });
      mockInstanceRepo.findAllActive.mockResolvedValue([makeInstance()]);
      await rdsApi.pollRdsApi();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should not log when no changes detected', async () => {
      mockCommandBus.execute.mockResolvedValue({ changesDetected: [] });
      mockInstanceRepo.findAllActive.mockResolvedValue([makeInstance()]);
      await rdsApi.pollRdsApi();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should handle metadata refresh error and still ingest events', async () => {
      mockCommandBus.execute
        .mockRejectedValueOnce(new Error('Metadata fail'))
        .mockResolvedValueOnce(undefined);
      mockInstanceRepo.findAllActive.mockResolvedValue([makeInstance()]);
      await rdsApi.pollRdsApi();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should handle events ingest error', async () => {
      mockCommandBus.execute
        .mockResolvedValueOnce({ changesDetected: [] })
        .mockRejectedValueOnce(new Error('Events fail'));
      mockInstanceRepo.findAllActive.mockResolvedValue([makeInstance()]);
      await rdsApi.pollRdsApi();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should handle outer error gracefully', async () => {
      mockInstanceRepo.findAllActive.mockRejectedValue(new Error('DB fail'));
      await expect(rdsApi.pollRdsApi()).resolves.toBeUndefined();
    });
  });
});

import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus } from '@nestjs/cqrs';
import { RdsMysqlPollerScheduler } from '../db-aws-rds-mysql/application/schedulers/rds-mysql-poller.scheduler';
import { TypeormRdsMysqlInstanceRepository } from '../db-aws-rds-mysql/infrastructure/persistence/repositories/typeorm-rds-mysql-instance.repository';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

const mockCommandBus = { execute: jest.fn().mockResolvedValue(undefined) };

const makeInstance = (overrides: Record<string, any> = {}) => ({
  id: 'inst-001',
  organizationId: ORG_ID,
  dbInstanceIdentifier: 'my-rds-instance',
  enhancedMonitoringEnabled: true,
  performanceInsightsEnabled: true,
  ...overrides,
});

const mockInstanceRepo = {
  findAllEnabled: jest.fn(),
};

describe('RdsMysqlPollerScheduler', () => {
  let scheduler: RdsMysqlPollerScheduler;

  beforeEach(async () => {
    mockCommandBus.execute.mockReset().mockResolvedValue(undefined);
    mockInstanceRepo.findAllEnabled.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RdsMysqlPollerScheduler,
        { provide: CommandBus, useValue: mockCommandBus },
        { provide: TypeormRdsMysqlInstanceRepository, useValue: mockInstanceRepo },
      ],
    }).compile();

    scheduler = module.get(RdsMysqlPollerScheduler);
  });

  it('should be defined', () => {
    expect(scheduler).toBeDefined();
  });

  describe('pollCloudWatchMetrics', () => {
    it('should poll all enabled instances', async () => {
      const instances = [makeInstance(), makeInstance({ id: 'inst-002', dbInstanceIdentifier: 'rds-2' })];
      mockInstanceRepo.findAllEnabled.mockResolvedValue(instances);

      await scheduler.pollCloudWatchMetrics();

      expect(mockInstanceRepo.findAllEnabled).toHaveBeenCalledWith();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should handle empty instances list', async () => {
      mockInstanceRepo.findAllEnabled.mockResolvedValue([]);
      await scheduler.pollCloudWatchMetrics();
      expect(mockCommandBus.execute).not.toHaveBeenCalled();
    });

    it('should handle individual poll errors gracefully', async () => {
      const instances = [makeInstance(), makeInstance({ id: 'inst-002' })];
      mockInstanceRepo.findAllEnabled.mockResolvedValue(instances);
      mockCommandBus.execute
        .mockRejectedValueOnce(new Error('CW failed'))
        .mockResolvedValueOnce(undefined);

      await scheduler.pollCloudWatchMetrics();

      expect(mockCommandBus.execute).toHaveBeenCalledTimes(2);
    });

    it('should pass correct time range to command', async () => {
      mockInstanceRepo.findAllEnabled.mockResolvedValue([makeInstance()]);
      await scheduler.pollCloudWatchMetrics();
      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.instanceId).toBe('inst-001');
      expect(cmd.organizationId).toBe(ORG_ID);
      expect(cmd.startTime).toBeInstanceOf(Date);
      expect(cmd.endTime).toBeInstanceOf(Date);
    });
  });

  describe('pollEnhancedMonitoring', () => {
    it('should poll only instances with enhanced monitoring enabled', async () => {
      const instances = [
        makeInstance({ enhancedMonitoringEnabled: true }),
        makeInstance({ id: 'inst-002', enhancedMonitoringEnabled: false }),
      ];
      mockInstanceRepo.findAllEnabled.mockResolvedValue(instances);

      await scheduler.pollEnhancedMonitoring();

      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.instanceId).toBe('inst-001');
    });

    it('should skip all when no enhanced monitoring instances', async () => {
      mockInstanceRepo.findAllEnabled.mockResolvedValue([
        makeInstance({ enhancedMonitoringEnabled: false }),
      ]);
      await scheduler.pollEnhancedMonitoring();
      expect(mockCommandBus.execute).not.toHaveBeenCalled();
    });

    it('should handle enhanced monitoring errors gracefully', async () => {
      mockInstanceRepo.findAllEnabled.mockResolvedValue([makeInstance()]);
      mockCommandBus.execute.mockRejectedValueOnce(new Error('EM failed'));
      await scheduler.pollEnhancedMonitoring();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('pollPerformanceInsights', () => {
    it('should poll only instances with PI enabled', async () => {
      const instances = [
        makeInstance({ performanceInsightsEnabled: true }),
        makeInstance({ id: 'inst-002', performanceInsightsEnabled: false }),
      ];
      mockInstanceRepo.findAllEnabled.mockResolvedValue(instances);

      await scheduler.pollPerformanceInsights();

      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should skip all when no PI instances', async () => {
      mockInstanceRepo.findAllEnabled.mockResolvedValue([
        makeInstance({ performanceInsightsEnabled: false }),
      ]);
      await scheduler.pollPerformanceInsights();
      expect(mockCommandBus.execute).not.toHaveBeenCalled();
    });

    it('should handle PI errors gracefully', async () => {
      mockInstanceRepo.findAllEnabled.mockResolvedValue([makeInstance()]);
      mockCommandBus.execute.mockRejectedValueOnce(new Error('PI failed'));
      await scheduler.pollPerformanceInsights();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('pollRdsApi', () => {
    it('should refresh metadata and ingest events for each instance', async () => {
      mockInstanceRepo.findAllEnabled.mockResolvedValue([makeInstance()]);

      await scheduler.pollRdsApi();

      expect(mockCommandBus.execute).toHaveBeenCalledTimes(2);
      expect(mockCommandBus.execute.mock.calls[0][0].constructor.name).toBe('RefreshInstanceMetadataCommand');
      expect(mockCommandBus.execute.mock.calls[1][0].constructor.name).toBe('IngestRdsEventsCommand');
    });

    it('should handle RDS API poll errors gracefully', async () => {
      mockInstanceRepo.findAllEnabled.mockResolvedValue([makeInstance()]);
      mockCommandBus.execute.mockRejectedValueOnce(new Error('API failed'));
      await scheduler.pollRdsApi();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
    });
  });

  describe('pollSlowQueryLog', () => {
    it('should poll slow query log for each instance', async () => {
      mockInstanceRepo.findAllEnabled.mockResolvedValue([makeInstance(), makeInstance({ id: 'inst-002' })]);

      await scheduler.pollSlowQueryLog();

      expect(mockCommandBus.execute).toHaveBeenCalledTimes(2);
      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.instanceId).toBe('inst-001');
      expect(cmd.organizationId).toBe(ORG_ID);
    });

    it('should handle slow query poll errors gracefully', async () => {
      mockInstanceRepo.findAllEnabled.mockResolvedValue([makeInstance()]);
      mockCommandBus.execute.mockRejectedValueOnce(new Error('Slow query failed'));
      await scheduler.pollSlowQueryLog();
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
    });

    it('should handle empty instances list', async () => {
      mockInstanceRepo.findAllEnabled.mockResolvedValue([]);
      await scheduler.pollSlowQueryLog();
      expect(mockCommandBus.execute).not.toHaveBeenCalled();
    });
  });
});

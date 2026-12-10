import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus } from '@nestjs/cqrs';
import { DynamoDBAlertEvaluatorScheduler } from '../db-aws-dynamodb/application/schedulers/DynamoDBAlertEvaluator.scheduler';
import { DynamoDBMetadataScheduler } from '../db-aws-dynamodb/application/schedulers/DynamoDBMetadata.scheduler';
import { DynamoDBMetricsScheduler } from '../db-aws-dynamodb/application/schedulers/DynamoDBMetrics.scheduler';

const ORG_ID = 'a0000000-0000-0000-0000-000000000001';

const mockCommandBus = { execute: jest.fn() };

describe('DynamoDB Schedulers', () => {
  let alertEvaluator: DynamoDBAlertEvaluatorScheduler;
  let metadataScheduler: DynamoDBMetadataScheduler;
  let metricsScheduler: DynamoDBMetricsScheduler;

  beforeEach(async () => {
    mockCommandBus.execute.mockReset();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DynamoDBAlertEvaluatorScheduler,
        DynamoDBMetadataScheduler,
        DynamoDBMetricsScheduler,
        { provide: CommandBus, useValue: mockCommandBus },
      ],
    }).compile();

    alertEvaluator = module.get(DynamoDBAlertEvaluatorScheduler);
    metadataScheduler = module.get(DynamoDBMetadataScheduler);
    metricsScheduler = module.get(DynamoDBMetricsScheduler);
  });

  describe('DynamoDBAlertEvaluatorScheduler', () => {
    it('should be defined', () => {
      expect(alertEvaluator).toBeDefined();
    });

    it('should execute evaluateAlerts without error', async () => {
      await expect(alertEvaluator.evaluateAlerts()).resolves.toBeUndefined();
    });

    it('should execute evaluateForOrganization and dispatch command', async () => {
      mockCommandBus.execute.mockResolvedValue(undefined);
      await alertEvaluator.evaluateForOrganization(ORG_ID);
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd).toBeDefined();
      expect(cmd.organizationId).toBe(ORG_ID);
    });
  });

  describe('DynamoDBMetadataScheduler', () => {
    it('should be defined', () => {
      expect(metadataScheduler).toBeDefined();
    });

    it('should execute syncMetadata without error', async () => {
      await expect(metadataScheduler.syncMetadata()).resolves.toBeUndefined();
    });

    it('should execute syncForInstance and dispatch command', async () => {
      mockCommandBus.execute.mockResolvedValue(undefined);
      await metadataScheduler.syncForInstance(
        'inst-001',
        ORG_ID,
        'us-east-1',
        { accessKeyId: 'key', secretAccessKey: 'secret', roleArn: 'arn:role' },
      );
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.instanceId).toBe('inst-001');
      expect(cmd.organizationId).toBe(ORG_ID);
      expect(cmd.region).toBe('us-east-1');
      expect(cmd.accessKeyId).toBe('key');
      expect(cmd.secretAccessKey).toBe('secret');
      expect(cmd.roleArn).toBe('arn:role');
    });

    it('should execute syncForInstance without credentials', async () => {
      mockCommandBus.execute.mockResolvedValue(undefined);
      await metadataScheduler.syncForInstance('inst-002', ORG_ID, 'eu-west-1');
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.accessKeyId).toBeUndefined();
      expect(cmd.secretAccessKey).toBeUndefined();
      expect(cmd.roleArn).toBeUndefined();
    });
  });

  describe('DynamoDBMetricsScheduler', () => {
    it('should be defined', () => {
      expect(metricsScheduler).toBeDefined();
    });

    it('should execute collectMetrics without error', async () => {
      await expect(metricsScheduler.collectMetrics()).resolves.toBeUndefined();
    });

    it('should execute collectForInstance and return result', async () => {
      mockCommandBus.execute.mockResolvedValue(42);
      const result = await metricsScheduler.collectForInstance(
        'inst-001',
        ORG_ID,
        'us-east-1',
        { accessKeyId: 'key', secretAccessKey: 'secret' },
      );
      expect(result).toBe(42);
      expect(mockCommandBus.execute).toHaveBeenCalledTimes(1);
      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.instanceId).toBe('inst-001');
      expect(cmd.organizationId).toBe(ORG_ID);
      expect(cmd.region).toBe('us-east-1');
    });

    it('should execute collectForInstance without credentials', async () => {
      mockCommandBus.execute.mockResolvedValue(0);
      const result = await metricsScheduler.collectForInstance('inst-003', ORG_ID, 'ap-south-1');
      expect(result).toBe(0);
      const cmd = mockCommandBus.execute.mock.calls[0][0];
      expect(cmd.accessKeyId).toBeUndefined();
      expect(cmd.secretAccessKey).toBeUndefined();
      expect(cmd.roleArn).toBeUndefined();
    });
  });
});

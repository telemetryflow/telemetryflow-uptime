import { CreateDetectionRuleHandler } from '../anomaly-detection/application/handlers/CreateDetectionRule.handler';
import { CreateDetectionRuleCommand } from '../anomaly-detection/application/commands/CreateDetectionRule.command';
import type { IDetectionRuleRepository } from '../anomaly-detection/domain/repositories/IDetectionRuleRepository';
import { DetectionRule } from '../anomaly-detection/domain/aggregates/DetectionRule';

function makeCommand(overrides: Partial<CreateDetectionRuleCommand> = {}): CreateDetectionRuleCommand {
  return new CreateDetectionRuleCommand(
    overrides.organizationId ?? 'org-1',
    overrides.createdBy ?? 'user-1',
    overrides.name ?? 'CPU Spike',
    overrides.metricName ?? 'system.cpu.utilization',
    overrides.signalType ?? 'metric',
    overrides.detectionMethod ?? 'z-score',
    overrides.lookbackWeeks ?? 4,
    overrides.temporalSegmentation ?? true,
    overrides.warningSigma ?? 3.0,
    overrides.criticalSigma ?? 5.0,
    overrides.minDataPoints ?? 30,
    overrides.stddevFloor ?? 0.001,
    overrides.createAlertOnAnomaly ?? true,
    overrides.workspaceId,
    overrides.notificationChannelIds ?? [],
  );
}

describe('CreateDetectionRuleHandler', () => {
  let handler: CreateDetectionRuleHandler;
  let mockRepo: jest.Mocked<IDetectionRuleRepository>;

  beforeEach(() => {
    mockRepo = {
      save: jest.fn(),
      findById: jest.fn(),
      findByOrganization: jest.fn(),
      countByOrganization: jest.fn(),
      findActiveByOrganization: jest.fn(),
      delete: jest.fn(),
    } as jest.Mocked<IDetectionRuleRepository>;

    handler = new CreateDetectionRuleHandler(mockRepo);
  });

  it('should create a DetectionRule with initializing state and call repo.save', async () => {
    mockRepo.save.mockResolvedValue(undefined as any);
    const cmd = makeCommand();

    await handler.execute(cmd);

    expect(mockRepo.save).toHaveBeenCalledTimes(1);
    const savedRule: DetectionRule = mockRepo.save.mock.calls[0][0];
    expect(savedRule).toBeInstanceOf(DetectionRule);
    expect(savedRule.state).toBe('initializing');
    expect(savedRule.baselineStatus).toBe('pending');
    expect(savedRule.organizationId).toBe('org-1');
    expect(savedRule.name).toBe('CPU Spike');
  });

  it('should assign a UUID as the rule id', async () => {
    mockRepo.save.mockResolvedValue(undefined as any);
    await handler.execute(makeCommand());
    const savedRule: DetectionRule = mockRepo.save.mock.calls[0][0];
    expect(savedRule.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('should default notificationChannelIds to empty array when not provided', async () => {
    mockRepo.save.mockResolvedValue(undefined as any);
    const cmd = makeCommand({ notificationChannelIds: undefined });
    await handler.execute(cmd);
    const savedRule: DetectionRule = mockRepo.save.mock.calls[0][0];
    expect(savedRule.notificationChannelIds).toEqual([]);
  });

  it('should propagate workspaceId when provided', async () => {
    mockRepo.save.mockResolvedValue(undefined as any);
    const cmd = makeCommand({ workspaceId: 'ws-99' });
    await handler.execute(cmd);
    const savedRule: DetectionRule = mockRepo.save.mock.calls[0][0];
    expect(savedRule.workspaceId).toBe('ws-99');
  });

  it('should propagate baseline config fields', async () => {
    mockRepo.save.mockResolvedValue(undefined as any);
    const cmd = makeCommand({
      warningSigma: 2.5,
      criticalSigma: 4.0,
      lookbackWeeks: 8,
    });
    await handler.execute(cmd);
    const savedRule: DetectionRule = mockRepo.save.mock.calls[0][0];
    expect(savedRule.baselineConfig.warningSigma).toBe(2.5);
    expect(savedRule.baselineConfig.criticalSigma).toBe(4.0);
    expect(savedRule.baselineConfig.lookbackWeeks).toBe(8);
  });

  it('should propagate repo save result', async () => {
    const expected = { id: 'returned-id' };
    mockRepo.save.mockResolvedValue(expected as any);
    const result = await handler.execute(makeCommand());
    expect(result).toBe(expected);
  });
});

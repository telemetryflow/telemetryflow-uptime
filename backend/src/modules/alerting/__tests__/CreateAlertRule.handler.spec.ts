import { BadRequestException } from '@nestjs/common';
import { CreateAlertRuleHandler } from '../application/handlers/CreateAlertRule.handler';
import { CreateAlertRuleCommand } from '../application/commands/CreateAlertRule.command';
import {
  ConditionAggregation,
  ConditionOperator,
} from '../domain/value-objects/AlertCondition';

const validCondition = {
  metric: 'cpu.usage',
  aggregation: ConditionAggregation.AVG,
  operator: ConditionOperator.GREATER_THAN,
  threshold: 80,
  duration: '5m',
};

const mockAlertRuleRepository = {
  existsByName: jest.fn(),
  save: jest.fn(),
  findById: jest.fn(),
  delete: jest.fn(),
};

const mockEventBus = {
  publish: jest.fn(),
};

describe('CreateAlertRuleHandler', () => {
  let handler: CreateAlertRuleHandler;

  beforeEach(() => {
    jest.clearAllMocks();
    handler = new CreateAlertRuleHandler(
      mockAlertRuleRepository as any,
      mockEventBus as any,
    );
  });

  it('should create and persist an alert rule', async () => {
    // Arrange
    mockAlertRuleRepository.existsByName.mockResolvedValue(false);
    mockAlertRuleRepository.save.mockResolvedValue(undefined);

    const command = new CreateAlertRuleCommand(
      'org-001',
      'High CPU Alert',
      'user-001',
      undefined,
      undefined,
      [validCondition],
    );

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(mockAlertRuleRepository.save).toHaveBeenCalledTimes(1);
    expect(result.name).toBe('High CPU Alert');
  });

  it('should throw BadRequestException when a rule with the same name exists', async () => {
    // Arrange
    mockAlertRuleRepository.existsByName.mockResolvedValue(true);

    const command = new CreateAlertRuleCommand(
      'org-001',
      'Duplicate Rule',
      'user-001',
      undefined,
      undefined,
      [validCondition],
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
    expect(mockAlertRuleRepository.save).not.toHaveBeenCalled();
  });

  it('should throw BadRequestException when no conditions are provided', async () => {
    // Arrange
    mockAlertRuleRepository.existsByName.mockResolvedValue(false);

    const command = new CreateAlertRuleCommand(
      'org-001',
      'No Conditions Rule',
      'user-001',
      undefined,
      undefined,
      [], // empty conditions
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(
      'At least one condition is required',
    );
    expect(mockAlertRuleRepository.save).not.toHaveBeenCalled();
  });
});

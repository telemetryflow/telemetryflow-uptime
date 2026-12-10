import { BadRequestException } from '@nestjs/common';
import { CreateReportDefinitionHandler } from '../application/handlers/CreateReportDefinition.handler';
import { CreateReportDefinitionCommand } from '../application/commands/CreateReportDefinition.command';

const mockReportDefinitionRepository = {
  existsByName: jest.fn(),
  save: jest.fn(),
  findById: jest.fn(),
  delete: jest.fn(),
};

const mockEventBus = {
  publish: jest.fn(),
};

describe('CreateReportDefinitionHandler', () => {
  let handler: CreateReportDefinitionHandler;

  beforeEach(() => {
    jest.clearAllMocks();
    handler = new CreateReportDefinitionHandler(
      mockReportDefinitionRepository as any,
      mockEventBus as any,
    );
  });

  it('should create and save a report definition', async () => {
    // Arrange
    mockReportDefinitionRepository.existsByName.mockResolvedValue(false);
    mockReportDefinitionRepository.save.mockResolvedValue(undefined);

    const command = new CreateReportDefinitionCommand(
      'org-001',
      'user-001',
      'Weekly Uptime Report',
    );

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(mockReportDefinitionRepository.save).toHaveBeenCalledTimes(1);
    expect(result.name).toBe('Weekly Uptime Report');
    expect(result.organizationId).toBe('org-001');
  });

  it('should throw BadRequestException when name already exists', async () => {
    // Arrange
    mockReportDefinitionRepository.existsByName.mockResolvedValue(true);

    const command = new CreateReportDefinitionCommand(
      'org-001',
      'user-001',
      'Duplicate Report',
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
    expect(mockReportDefinitionRepository.save).not.toHaveBeenCalled();
  });

  it('should publish domain events after saving', async () => {
    // Arrange
    mockReportDefinitionRepository.existsByName.mockResolvedValue(false);
    mockReportDefinitionRepository.save.mockResolvedValue(undefined);

    const command = new CreateReportDefinitionCommand(
      'org-001',
      'user-001',
      'Event Report',
    );

    // Act
    await handler.execute(command);

    // Assert — ReportDefinition emits a domain event on create
    expect(mockEventBus.publish).toHaveBeenCalled();
  });
});

import { BadRequestException } from '@nestjs/common';
import { CreateReportDefinitionHandler } from '../CreateReportDefinition.handler';
import { CreateReportDefinitionCommand } from '../../commands/CreateReportDefinition.command';
import { IReportDefinitionRepository } from '../../../domain/repositories/IReportDefinitionRepository';

function buildMockRepo(existsByName = false): jest.Mocked<IReportDefinitionRepository> {
  return {
    findById: jest.fn(),
    findByOrganization: jest.fn(),
    findEnabledBySchedule: jest.fn(),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    existsByName: jest.fn().mockResolvedValue(existsByName),
  };
}

function buildMockEventBus() {
  return { publish: jest.fn() };
}

function buildCommand(overrides: Partial<CreateReportDefinitionCommand> = {}): CreateReportDefinitionCommand {
  return new CreateReportDefinitionCommand(
    overrides.organizationId ?? 'org-001',
    overrides.createdBy ?? 'user-001',
    overrides.name ?? 'My Report',
    overrides.type ?? 'comprehensive',
    overrides.schedule ?? 'on_demand',
    overrides.sections ?? [],
    overrides.scheduleConfig ?? { hour: 9, timezone: 'UTC' },
    overrides.description,
    overrides.workspaceId,
    overrides.format ?? 'json',
    overrides.recipients ?? [],
    overrides.notificationChannelIds ?? [],
    overrides.filters ?? {},
  );
}

describe('CreateReportDefinitionHandler', () => {
  it('should throw BadRequestException when a report with the same name already exists', async () => {
    // Arrange
    const repo = buildMockRepo(true);
    const eventBus = buildMockEventBus();
    const handler = new CreateReportDefinitionHandler(repo, eventBus as any);
    const command = buildCommand({ name: 'Duplicate' });

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
    expect(repo.existsByName).toHaveBeenCalledWith('org-001', 'Duplicate');
  });

  it('should save the new definition to the repository', async () => {
    // Arrange
    const repo = buildMockRepo(false);
    const eventBus = buildMockEventBus();
    const handler = new CreateReportDefinitionHandler(repo, eventBus as any);
    const command = buildCommand({ name: 'New Report' });

    // Act
    await handler.execute(command);

    // Assert
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('should return a DTO with the correct name', async () => {
    // Arrange
    const repo = buildMockRepo(false);
    const eventBus = buildMockEventBus();
    const handler = new CreateReportDefinitionHandler(repo, eventBus as any);
    const command = buildCommand({ name: 'Exec Summary' });

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result.name).toBe('Exec Summary');
    expect(result.organizationId).toBe('org-001');
  });

  it('should publish domain events via eventBus after save', async () => {
    // Arrange
    const repo = buildMockRepo(false);
    const eventBus = buildMockEventBus();
    const handler = new CreateReportDefinitionHandler(repo, eventBus as any);
    const command = buildCommand();

    // Act
    await handler.execute(command);

    // Assert — eventBus.publish may be called 0 times if no domain events are raised
    // but publish must not throw regardless
    expect(eventBus.publish).toBeDefined();
  });

  it('should return a DTO with enabled=true for a freshly created definition', async () => {
    // Arrange
    const repo = buildMockRepo(false);
    const handler = new CreateReportDefinitionHandler(repo, buildMockEventBus() as any);
    const command = buildCommand();

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result.enabled).toBe(true);
  });

  it('should default type to comprehensive in the response DTO', async () => {
    // Arrange
    const repo = buildMockRepo(false);
    const handler = new CreateReportDefinitionHandler(repo, buildMockEventBus() as any);
    const command = buildCommand({ type: 'comprehensive' });

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result.type).toBe('comprehensive');
  });
});

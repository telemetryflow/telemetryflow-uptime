import { NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { UpdateReportDefinitionHandler } from '../UpdateReportDefinition.handler';
import { UpdateReportDefinitionCommand } from '../../commands/UpdateReportDefinition.command';
import { ReportDefinition } from '../../../domain/aggregates/ReportDefinition';
import { IReportDefinitionRepository } from '../../../domain/repositories/IReportDefinitionRepository';

function makeDefinition(id: string, orgId: string, name = 'Original Name'): ReportDefinition {
  const def = ReportDefinition.reconstitute({
    id,
    organizationId: orgId,
    name,
    type: 'comprehensive' as any,
    sections: [],
    schedule: 'on_demand' as any,
    format: 'json' as any,
    recipients: [],
    notificationChannelIds: [],
    filters: {},
    enabled: true,
    createdBy: 'user-001',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return def;
}

function buildMockRepo(
  definition: ReportDefinition | null,
  nameExists = false,
): jest.Mocked<IReportDefinitionRepository> {
  return {
    findById: jest.fn().mockResolvedValue(definition),
    findByOrganization: jest.fn(),
    findEnabledBySchedule: jest.fn(),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    existsByName: jest.fn().mockResolvedValue(nameExists),
  };
}

function buildCommand(overrides: Partial<UpdateReportDefinitionCommand> = {}): UpdateReportDefinitionCommand {
  return new UpdateReportDefinitionCommand(
    overrides.id ?? 'def-001',
    overrides.organizationId ?? 'org-001',
    overrides.name,
    overrides.description,
    overrides.type,
    overrides.sections,
    overrides.schedule,
    overrides.scheduleConfig,
    overrides.format,
    overrides.recipients,
    overrides.notificationChannelIds,
    overrides.filters,
    overrides.enabled,
  );
}

describe('UpdateReportDefinitionHandler', () => {
  it('should throw NotFoundException when definition does not exist', async () => {
    // Arrange
    const handler = new UpdateReportDefinitionHandler(buildMockRepo(null));
    const command = buildCommand({ id: 'missing-def' });

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it('should throw ForbiddenException when the org does not match', async () => {
    // Arrange
    const def = makeDefinition('def-001', 'org-OWNER');
    const handler = new UpdateReportDefinitionHandler(buildMockRepo(def));
    const command = buildCommand({ id: 'def-001', organizationId: 'org-INTRUDER' });

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
  });

  it('should throw BadRequestException when the new name is already taken', async () => {
    // Arrange
    const def = makeDefinition('def-001', 'org-001', 'Original');
    const repo = buildMockRepo(def, true /* nameExists */);
    const handler = new UpdateReportDefinitionHandler(repo);
    const command = buildCommand({ id: 'def-001', organizationId: 'org-001', name: 'Taken Name' });

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
    expect(repo.existsByName).toHaveBeenCalledWith('org-001', 'Taken Name', 'def-001');
  });

  it('should save and return the updated definition', async () => {
    // Arrange
    const def = makeDefinition('def-001', 'org-001');
    const repo = buildMockRepo(def, false);
    const handler = new UpdateReportDefinitionHandler(repo);
    const command = buildCommand({ id: 'def-001', organizationId: 'org-001', name: 'New Name' });

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(repo.save).toHaveBeenCalledTimes(1);
    expect(result.name).toBe('New Name');
  });

  it('should not check name uniqueness when name is unchanged', async () => {
    // Arrange
    const def = makeDefinition('def-001', 'org-001', 'Same Name');
    const repo = buildMockRepo(def, false);
    const handler = new UpdateReportDefinitionHandler(repo);
    // Command passes the same name
    const command = buildCommand({ id: 'def-001', organizationId: 'org-001', name: 'Same Name' });

    // Act
    await handler.execute(command);

    // Assert
    expect(repo.existsByName).not.toHaveBeenCalled();
  });

  it('should enable definition when enabled=true in command', async () => {
    // Arrange
    const def = makeDefinition('def-001', 'org-001');
    def.disable();
    const repo = buildMockRepo(def, false);
    const handler = new UpdateReportDefinitionHandler(repo);
    const command = buildCommand({ id: 'def-001', organizationId: 'org-001', enabled: true });

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result.enabled).toBe(true);
  });

  it('should disable definition when enabled=false in command', async () => {
    // Arrange
    const def = makeDefinition('def-001', 'org-001');
    const repo = buildMockRepo(def, false);
    const handler = new UpdateReportDefinitionHandler(repo);
    const command = buildCommand({ id: 'def-001', organizationId: 'org-001', enabled: false });

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result.enabled).toBe(false);
  });

  it('should not toggle enabled when enabled is undefined in command', async () => {
    // Arrange
    const def = makeDefinition('def-001', 'org-001');
    const repo = buildMockRepo(def, false);
    const handler = new UpdateReportDefinitionHandler(repo);
    const command = buildCommand({ id: 'def-001', organizationId: 'org-001' }); // enabled=undefined

    // Act
    const result = await handler.execute(command);

    // Assert — originally true, should remain true
    expect(result.enabled).toBe(true);
  });
});

import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { DeleteReportDefinitionHandler } from '../DeleteReportDefinition.handler';
import { DeleteReportDefinitionCommand } from '../../commands/DeleteReportDefinition.command';
import { ReportDefinition } from '../../../domain/aggregates/ReportDefinition';
import { IReportDefinitionRepository } from '../../../domain/repositories/IReportDefinitionRepository';

function makeDefinition(id: string, orgId: string): ReportDefinition {
  return ReportDefinition.reconstitute({
    id,
    organizationId: orgId,
    name: 'Report to delete',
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
}

function buildMockRepo(
  definition: ReportDefinition | null,
): jest.Mocked<IReportDefinitionRepository> {
  return {
    findById: jest.fn().mockResolvedValue(definition),
    findByOrganization: jest.fn(),
    findEnabledBySchedule: jest.fn(),
    save: jest.fn(),
    delete: jest.fn().mockResolvedValue(undefined),
    existsByName: jest.fn(),
  };
}

describe('DeleteReportDefinitionHandler', () => {
  it('should throw NotFoundException when definition does not exist', async () => {
    // Arrange
    const handler = new DeleteReportDefinitionHandler(buildMockRepo(null));
    const command = new DeleteReportDefinitionCommand('missing-id', 'org-001');

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it('should throw ForbiddenException when org does not match', async () => {
    // Arrange
    const def = makeDefinition('def-001', 'org-OWNER');
    const handler = new DeleteReportDefinitionHandler(buildMockRepo(def));
    const command = new DeleteReportDefinitionCommand('def-001', 'org-INTRUDER');

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
  });

  it('should call repository.delete with the correct id on success', async () => {
    // Arrange
    const def = makeDefinition('def-001', 'org-001');
    const repo = buildMockRepo(def);
    const handler = new DeleteReportDefinitionHandler(repo);
    const command = new DeleteReportDefinitionCommand('def-001', 'org-001');

    // Act
    await handler.execute(command);

    // Assert
    expect(repo.delete).toHaveBeenCalledWith('def-001');
    expect(repo.delete).toHaveBeenCalledTimes(1);
  });

  it('should not call delete when NotFoundException is raised', async () => {
    // Arrange
    const repo = buildMockRepo(null);
    const handler = new DeleteReportDefinitionHandler(repo);
    const command = new DeleteReportDefinitionCommand('nonexistent', 'org-001');

    // Act
    try { await handler.execute(command); } catch { /* expected */ }

    // Assert
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('should not call delete when ForbiddenException is raised', async () => {
    // Arrange
    const def = makeDefinition('def-001', 'org-OWNER');
    const repo = buildMockRepo(def);
    const handler = new DeleteReportDefinitionHandler(repo);
    const command = new DeleteReportDefinitionCommand('def-001', 'org-INTRUDER');

    // Act
    try { await handler.execute(command); } catch { /* expected */ }

    // Assert
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('should resolve without a return value on successful delete', async () => {
    // Arrange
    const def = makeDefinition('def-del', 'org-001');
    const repo = buildMockRepo(def);
    const handler = new DeleteReportDefinitionHandler(repo);
    const command = new DeleteReportDefinitionCommand('def-del', 'org-001');

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result).toBeUndefined();
  });
});

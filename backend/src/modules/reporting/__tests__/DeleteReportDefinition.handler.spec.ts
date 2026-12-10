import { NotFoundException, ForbiddenException } from '@nestjs/common';
import { DeleteReportDefinitionHandler } from '../application/handlers/DeleteReportDefinition.handler';
import { DeleteReportDefinitionCommand } from '../application/commands/DeleteReportDefinition.command';

const mockDefinition = {
  getOrganizationId: () => 'org-001',
};

const mockReportDefinitionRepository = {
  findById: jest.fn(),
  delete: jest.fn(),
};

describe('DeleteReportDefinitionHandler', () => {
  let handler: DeleteReportDefinitionHandler;

  beforeEach(() => {
    jest.clearAllMocks();
    handler = new DeleteReportDefinitionHandler(
      mockReportDefinitionRepository as any,
    );
  });

  it('should delete a report definition that belongs to the organization', async () => {
    // Arrange
    mockReportDefinitionRepository.findById.mockResolvedValue(mockDefinition);
    mockReportDefinitionRepository.delete.mockResolvedValue(undefined);

    const command = new DeleteReportDefinitionCommand('def-001', 'org-001');

    // Act
    await handler.execute(command);

    // Assert
    expect(mockReportDefinitionRepository.delete).toHaveBeenCalledWith('def-001');
  });

  it('should throw NotFoundException when definition does not exist', async () => {
    // Arrange
    mockReportDefinitionRepository.findById.mockResolvedValue(null);

    const command = new DeleteReportDefinitionCommand('missing-id', 'org-001');

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    expect(mockReportDefinitionRepository.delete).not.toHaveBeenCalled();
  });

  it('should throw ForbiddenException when org IDs do not match', async () => {
    // Arrange
    mockReportDefinitionRepository.findById.mockResolvedValue(mockDefinition); // org-001

    const command = new DeleteReportDefinitionCommand('def-001', 'org-OTHER');

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(ForbiddenException);
    expect(mockReportDefinitionRepository.delete).not.toHaveBeenCalled();
  });
});

import { NotFoundException } from '@nestjs/common';
import { DeleteDashboardHandler } from '../application/handlers/DeleteDashboard.handler';
import { DeleteDashboardCommand } from '../application/commands/DeleteDashboard.command';

const mockDashboard = {
  getOrganizationId: () => 'org-001',
};

const mockDashboardRepository = {
  findById: jest.fn(),
  delete: jest.fn(),
};

const mockEventBus = {
  publish: jest.fn(),
};

describe('DeleteDashboardHandler', () => {
  let handler: DeleteDashboardHandler;

  beforeEach(() => {
    jest.clearAllMocks();
    handler = new DeleteDashboardHandler(
      mockDashboardRepository as any,
      mockEventBus as any,
    );
  });

  it('should delete a dashboard that belongs to the organization', async () => {
    // Arrange
    mockDashboardRepository.findById.mockResolvedValue(mockDashboard);
    mockDashboardRepository.delete.mockResolvedValue(undefined);

    const command = new DeleteDashboardCommand('dash-001', 'org-001', 'user-001');

    // Act
    await handler.execute(command);

    // Assert
    expect(mockDashboardRepository.delete).toHaveBeenCalledWith('dash-001');
    expect(mockEventBus.publish).toHaveBeenCalledTimes(1);
  });

  it('should throw NotFoundException when dashboard does not exist', async () => {
    // Arrange
    mockDashboardRepository.findById.mockResolvedValue(null);

    const command = new DeleteDashboardCommand('missing-id', 'org-001', 'user-001');

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    expect(mockDashboardRepository.delete).not.toHaveBeenCalled();
  });

  it('should throw NotFoundException when dashboard belongs to a different organization', async () => {
    // Arrange
    mockDashboardRepository.findById.mockResolvedValue(mockDashboard); // org-001
    const command = new DeleteDashboardCommand('dash-001', 'org-OTHER', 'user-001');

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
    expect(mockDashboardRepository.delete).not.toHaveBeenCalled();
  });
});

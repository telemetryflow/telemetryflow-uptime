import { CreateDashboardHandler } from '../application/handlers/CreateDashboard.handler';
import { CreateDashboardCommand } from '../application/commands/CreateDashboard.command';

const mockDashboardRepository = {
  existsByName: jest.fn(),
  save: jest.fn(),
  findById: jest.fn(),
  findAll: jest.fn(),
  delete: jest.fn(),
};

const mockEventBus = {
  publish: jest.fn(),
};

describe('CreateDashboardHandler', () => {
  let handler: CreateDashboardHandler;

  beforeEach(() => {
    jest.clearAllMocks();
    handler = new CreateDashboardHandler(
      mockDashboardRepository as any,
      mockEventBus as any,
    );
  });

  it('should create and persist a dashboard', async () => {
    // Arrange
    mockDashboardRepository.existsByName.mockResolvedValue(false);
    mockDashboardRepository.save.mockResolvedValue(undefined);

    const command = new CreateDashboardCommand(
      'org-001',
      'user-001',
      'My Dashboard',
    );

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(mockDashboardRepository.save).toHaveBeenCalledTimes(1);
    expect(result.name).toBe('My Dashboard');
    expect(result.organizationId).toBe('org-001');
  });

  it('should throw when a dashboard with the same name already exists', async () => {
    // Arrange
    mockDashboardRepository.existsByName.mockResolvedValue(true);

    const command = new CreateDashboardCommand(
      'org-001',
      'user-001',
      'Existing Dashboard',
    );

    // Act & Assert
    await expect(handler.execute(command)).rejects.toThrow(
      'Dashboard with name "Existing Dashboard" already exists',
    );
    expect(mockDashboardRepository.save).not.toHaveBeenCalled();
  });

  it('should publish domain events after saving', async () => {
    // Arrange
    mockDashboardRepository.existsByName.mockResolvedValue(false);
    mockDashboardRepository.save.mockResolvedValue(undefined);

    const command = new CreateDashboardCommand(
      'org-001',
      'user-001',
      'Event Dashboard',
    );

    // Act
    await handler.execute(command);

    // Assert
    expect(mockEventBus.publish).toHaveBeenCalledTimes(1);
  });
});

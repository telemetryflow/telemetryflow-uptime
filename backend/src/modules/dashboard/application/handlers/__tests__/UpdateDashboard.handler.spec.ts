import { NotFoundException } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';
import { UpdateDashboardHandler } from '../UpdateDashboard.handler';
import { UpdateDashboardCommand } from '../../commands/UpdateDashboard.command';
import { IDashboardRepository } from '../../../domain/repositories/IDashboardRepository';
import { Dashboard } from '../../../domain/aggregates/Dashboard';

function makeRepo(): jest.Mocked<IDashboardRepository> {
  return {
    findById: jest.fn(),
    findByPublicToken: jest.fn(),
    findByExportToken: jest.fn(),
    findByOrganization: jest.fn(),
    findByWorkspace: jest.fn(),
    findFavorites: jest.fn(),
    save: jest.fn().mockResolvedValue(undefined),
    delete: jest.fn(),
    existsByName: jest.fn(),
  };
}

function makeEventBus(): jest.Mocked<EventBus> {
  return { publish: jest.fn() } as unknown as jest.Mocked<EventBus>;
}

function makeDashboard(orgId = 'org-1', name = 'Original Name') {
  return Dashboard.create({ organizationId: orgId, name, createdBy: 'user-1' });
}

describe('UpdateDashboardHandler', () => {
  let repo: jest.Mocked<IDashboardRepository>;
  let eventBus: jest.Mocked<EventBus>;
  let handler: UpdateDashboardHandler;

  beforeEach(() => {
    repo = makeRepo();
    eventBus = makeEventBus();
    handler = new UpdateDashboardHandler(repo, eventBus);
  });

  it('should update the dashboard name and return updated result', async () => {
    // Arrange
    const dashboard = makeDashboard();
    repo.findById.mockResolvedValue(dashboard);
    repo.existsByName.mockResolvedValue(false);
    const command = new UpdateDashboardCommand(
      dashboard.getId(),
      'org-1',
      'user-2',
      'Updated Name',
    );

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result.name).toBe('Updated Name');
    expect(result.version).toBe(2);
    expect(result.updatedAt).toBeInstanceOf(Date);
  });

  it('should throw NotFoundException when dashboard does not exist', async () => {
    repo.findById.mockResolvedValue(null);
    const command = new UpdateDashboardCommand('missing-id', 'org-1', 'user-1');
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException when organizationId does not match', async () => {
    const dashboard = makeDashboard('org-1');
    repo.findById.mockResolvedValue(dashboard);
    const command = new UpdateDashboardCommand(
      dashboard.getId(),
      'org-OTHER',
      'user-1',
      'New Name',
    );
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it('should throw when the new name already exists in the organization', async () => {
    const dashboard = makeDashboard();
    repo.findById.mockResolvedValue(dashboard);
    repo.existsByName.mockResolvedValue(true);
    const command = new UpdateDashboardCommand(
      dashboard.getId(),
      'org-1',
      'user-1',
      'Taken Name',
    );
    await expect(handler.execute(command)).rejects.toThrow(
      'Dashboard with name "Taken Name" already exists',
    );
  });

  it('should save the updated dashboard', async () => {
    const dashboard = makeDashboard();
    repo.findById.mockResolvedValue(dashboard);
    repo.existsByName.mockResolvedValue(false);
    const command = new UpdateDashboardCommand(
      dashboard.getId(),
      'org-1',
      'user-2',
      'New Name',
    );
    await handler.execute(command);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('should publish domain events after update', async () => {
    const dashboard = makeDashboard();
    repo.findById.mockResolvedValue(dashboard);
    repo.existsByName.mockResolvedValue(false);
    const command = new UpdateDashboardCommand(
      dashboard.getId(),
      'org-1',
      'user-2',
      'New Name',
    );
    await handler.execute(command);
    expect(eventBus.publish).toHaveBeenCalled();
  });

  it('should skip existsByName check when name is unchanged', async () => {
    const dashboard = makeDashboard('org-1', 'Original Name');
    repo.findById.mockResolvedValue(dashboard);
    const command = new UpdateDashboardCommand(
      dashboard.getId(),
      'org-1',
      'user-1',
      'Original Name',
    );
    await handler.execute(command);
    expect(repo.existsByName).not.toHaveBeenCalled();
  });
});

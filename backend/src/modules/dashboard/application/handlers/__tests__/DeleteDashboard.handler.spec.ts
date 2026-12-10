import { NotFoundException } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';
import { DeleteDashboardHandler } from '../DeleteDashboard.handler';
import { DeleteDashboardCommand } from '../../commands/DeleteDashboard.command';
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
    save: jest.fn(),
    delete: jest.fn().mockResolvedValue(undefined),
    existsByName: jest.fn(),
  };
}

function makeEventBus(): jest.Mocked<EventBus> {
  return { publish: jest.fn() } as unknown as jest.Mocked<EventBus>;
}

function makeDashboard(orgId = 'org-1') {
  return Dashboard.create({ organizationId: orgId, name: 'My Dashboard', createdBy: 'user-1' });
}

describe('DeleteDashboardHandler', () => {
  let repo: jest.Mocked<IDashboardRepository>;
  let eventBus: jest.Mocked<EventBus>;
  let handler: DeleteDashboardHandler;

  beforeEach(() => {
    repo = makeRepo();
    eventBus = makeEventBus();
    handler = new DeleteDashboardHandler(repo, eventBus);
  });

  it('should delete the dashboard and resolve without error', async () => {
    // Arrange
    const dashboard = makeDashboard();
    repo.findById.mockResolvedValue(dashboard);
    const command = new DeleteDashboardCommand(dashboard.getId(), 'org-1', 'user-1');

    // Act & Assert
    await expect(handler.execute(command)).resolves.toBeUndefined();
  });

  it('should call repository.delete with the correct id', async () => {
    const dashboard = makeDashboard();
    repo.findById.mockResolvedValue(dashboard);
    const command = new DeleteDashboardCommand(dashboard.getId(), 'org-1', 'user-1');
    await handler.execute(command);
    expect(repo.delete).toHaveBeenCalledWith(dashboard.getId());
  });

  it('should publish a DashboardDeletedEvent after deletion', async () => {
    const dashboard = makeDashboard();
    repo.findById.mockResolvedValue(dashboard);
    const command = new DeleteDashboardCommand(dashboard.getId(), 'org-1', 'user-1');
    await handler.execute(command);
    expect(eventBus.publish).toHaveBeenCalledTimes(1);
  });

  it('should throw NotFoundException when dashboard does not exist', async () => {
    repo.findById.mockResolvedValue(null);
    const command = new DeleteDashboardCommand('ghost-id', 'org-1', 'user-1');
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException when organizationId does not match', async () => {
    const dashboard = makeDashboard('org-1');
    repo.findById.mockResolvedValue(dashboard);
    const command = new DeleteDashboardCommand(dashboard.getId(), 'org-WRONG', 'user-1');
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it('should not call repository.delete when dashboard is not found', async () => {
    repo.findById.mockResolvedValue(null);
    const command = new DeleteDashboardCommand('ghost-id', 'org-1', 'user-1');
    await expect(handler.execute(command)).rejects.toThrow();
    expect(repo.delete).not.toHaveBeenCalled();
  });

  it('should not publish event when organization mismatch causes early exit', async () => {
    const dashboard = makeDashboard('org-1');
    repo.findById.mockResolvedValue(dashboard);
    const command = new DeleteDashboardCommand(dashboard.getId(), 'org-OTHER', 'user-1');
    await expect(handler.execute(command)).rejects.toThrow();
    expect(eventBus.publish).not.toHaveBeenCalled();
  });
});

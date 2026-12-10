import { NotFoundException } from '@nestjs/common';
import { ShareDashboardHandler } from '../ShareDashboard.handler';
import { ShareDashboardCommand } from '../../commands/ShareDashboard.command';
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

function makeDashboard(orgId = 'org-1') {
  return Dashboard.create({
    organizationId: orgId,
    name: 'Shared Dashboard',
    createdBy: 'user-1',
  });
}

describe('ShareDashboardHandler', () => {
  let repo: jest.Mocked<IDashboardRepository>;
  let handler: ShareDashboardHandler;

  beforeEach(() => {
    repo = makeRepo();
    handler = new ShareDashboardHandler(repo);
  });

  it('should make the dashboard public and return a publicToken', async () => {
    // Arrange
    const dashboard = makeDashboard();
    repo.findById.mockResolvedValue(dashboard);
    const command = new ShareDashboardCommand(dashboard.getId(), 'org-1', true);

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result.isPublic).toBe(true);
    expect(result.publicToken).toBeTruthy();
    expect(result.id).toBe(dashboard.getId());
  });

  it('should make the dashboard private and return no publicToken', async () => {
    // Arrange
    const dashboard = makeDashboard();
    dashboard.makePublic(); // start public
    repo.findById.mockResolvedValue(dashboard);
    const command = new ShareDashboardCommand(dashboard.getId(), 'org-1', false);

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result.isPublic).toBe(false);
    expect(result.publicToken).toBeUndefined();
  });

  it('should save the dashboard after changing visibility', async () => {
    const dashboard = makeDashboard();
    repo.findById.mockResolvedValue(dashboard);
    const command = new ShareDashboardCommand(dashboard.getId(), 'org-1', true);
    await handler.execute(command);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('should throw NotFoundException when dashboard does not exist', async () => {
    repo.findById.mockResolvedValue(null);
    const command = new ShareDashboardCommand('ghost-id', 'org-1', true);
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException when organizationId does not match', async () => {
    const dashboard = makeDashboard('org-1');
    repo.findById.mockResolvedValue(dashboard);
    const command = new ShareDashboardCommand(dashboard.getId(), 'org-OTHER', true);
    await expect(handler.execute(command)).rejects.toThrow(NotFoundException);
  });

  it('should not save when dashboard is not found', async () => {
    repo.findById.mockResolvedValue(null);
    const command = new ShareDashboardCommand('ghost-id', 'org-1', true);
    await expect(handler.execute(command)).rejects.toThrow();
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('should return a stable token when makePublic is called twice', async () => {
    const dashboard = makeDashboard();
    repo.findById.mockResolvedValue(dashboard);
    const command = new ShareDashboardCommand(dashboard.getId(), 'org-1', true);
    const result1 = await handler.execute(command);
    const result2 = await handler.execute(command);
    expect(result1.publicToken).toBe(result2.publicToken);
  });
});

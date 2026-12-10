import { NotFoundException } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';
import { CreateDashboardHandler } from '../CreateDashboard.handler';
import { CreateDashboardCommand } from '../../commands/CreateDashboard.command';
import { IDashboardRepository } from '../../../domain/repositories/IDashboardRepository';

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

describe('CreateDashboardHandler', () => {
  let repo: jest.Mocked<IDashboardRepository>;
  let eventBus: jest.Mocked<EventBus>;
  let handler: CreateDashboardHandler;

  beforeEach(() => {
    repo = makeRepo();
    eventBus = makeEventBus();
    handler = new CreateDashboardHandler(repo, eventBus);
  });

  const command = new CreateDashboardCommand(
    'org-1',
    'My Dashboard',
    'user-1',
    'A description',
    undefined,
    undefined,
    [],
    [],
    { from: 'now-1h', to: 'now' },
    0,
    ['infra'],
    false,
  );

  it('should create a dashboard and return the result', async () => {
    // Arrange
    repo.existsByName.mockResolvedValue(false);

    // Act
    const result = await handler.execute(command);

    // Assert
    expect(result.name).toBe('My Dashboard');
    expect(result.organizationId).toBe('org-1');
    expect(result.id).toBeTruthy();
    expect(result.createdAt).toBeInstanceOf(Date);
  });

  it('should call repository.save with the new dashboard', async () => {
    repo.existsByName.mockResolvedValue(false);
    await handler.execute(command);
    expect(repo.save).toHaveBeenCalledTimes(1);
  });

  it('should publish domain events via EventBus', async () => {
    repo.existsByName.mockResolvedValue(false);
    await handler.execute(command);
    expect(eventBus.publish).toHaveBeenCalledTimes(1);
  });

  it('should throw when a dashboard with the same name already exists', async () => {
    repo.existsByName.mockResolvedValue(true);
    await expect(handler.execute(command)).rejects.toThrow(
      'Dashboard with name "My Dashboard" already exists',
    );
  });

  it('should not save when the name already exists', async () => {
    repo.existsByName.mockResolvedValue(true);
    await expect(handler.execute(command)).rejects.toThrow();
    expect(repo.save).not.toHaveBeenCalled();
  });

  it('should check name existence against the correct organization', async () => {
    repo.existsByName.mockResolvedValue(false);
    await handler.execute(command);
    expect(repo.existsByName).toHaveBeenCalledWith('org-1', 'My Dashboard');
  });

  it('should include workspaceId in the result when provided', async () => {
    repo.existsByName.mockResolvedValue(false);
    const cmd = new CreateDashboardCommand(
      'org-1',
      'Workspace Dash',
      'user-1',
      undefined,
      'ws-42',
    );
    const result = await handler.execute(cmd);
    expect(result.workspaceId).toBe('ws-42');
  });
});

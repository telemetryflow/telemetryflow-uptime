import { NotFoundException } from '@nestjs/common';
import { GetDashboardHandler, GetDashboardByTokenHandler } from '../GetDashboard.handler';
import { GetDashboardQuery, GetDashboardByTokenQuery } from '../../queries/GetDashboard.query';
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
    delete: jest.fn(),
    existsByName: jest.fn(),
  };
}

function makeDashboard(orgId = 'org-1', isPublic = false) {
  const d = Dashboard.create({
    organizationId: orgId,
    name: 'Test Dashboard',
    createdBy: 'user-1',
    tags: ['k8s'],
    isPublic,
  });
  return d;
}

describe('GetDashboardHandler', () => {
  let repo: jest.Mocked<IDashboardRepository>;
  let handler: GetDashboardHandler;

  beforeEach(() => {
    repo = makeRepo();
    handler = new GetDashboardHandler(repo);
  });

  it('should return a DashboardDto when the dashboard exists and org matches', async () => {
    // Arrange
    const dashboard = makeDashboard();
    repo.findById.mockResolvedValue(dashboard);
    const query = new GetDashboardQuery(dashboard.getId(), 'org-1');

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result.id).toBe(dashboard.getId());
    expect(result.name).toBe('Test Dashboard');
    expect(result.organizationId).toBe('org-1');
    expect(result.tags).toEqual(['k8s']);
  });

  it('should include all DTO fields', async () => {
    const dashboard = makeDashboard();
    repo.findById.mockResolvedValue(dashboard);
    const query = new GetDashboardQuery(dashboard.getId(), 'org-1');
    const result = await handler.execute(query);

    expect(result).toMatchObject({
      version: 1,
      isPublic: false,
      isFavorite: false,
      widgets: [],
      variables: [],
    });
    expect(result.createdAt).toBeInstanceOf(Date);
    expect(result.updatedAt).toBeInstanceOf(Date);
  });

  it('should throw NotFoundException when the dashboard does not exist', async () => {
    repo.findById.mockResolvedValue(null);
    const query = new GetDashboardQuery('ghost-id', 'org-1');
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException when organizationId does not match', async () => {
    const dashboard = makeDashboard('org-1');
    repo.findById.mockResolvedValue(dashboard);
    const query = new GetDashboardQuery(dashboard.getId(), 'org-OTHER');
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });
});

describe('GetDashboardByTokenHandler', () => {
  let repo: jest.Mocked<IDashboardRepository>;
  let handler: GetDashboardByTokenHandler;

  beforeEach(() => {
    repo = makeRepo();
    handler = new GetDashboardByTokenHandler(repo);
  });

  it('should return DTO for a valid public token', async () => {
    // Arrange
    const dashboard = makeDashboard('org-1', false);
    const token = dashboard.makePublic();
    repo.findByPublicToken.mockResolvedValue(dashboard);
    const query = new GetDashboardByTokenQuery(token);

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result.id).toBe(dashboard.getId());
    expect(result.isPublic).toBe(true);
  });

  it('should throw NotFoundException when no dashboard matches the token', async () => {
    repo.findByPublicToken.mockResolvedValue(null);
    const query = new GetDashboardByTokenQuery('invalid-token');
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });

  it('should throw NotFoundException when dashboard is found but is not public', async () => {
    // Arrange: a dashboard that somehow has a token but isPublic=false
    const dashboard = makeDashboard('org-1', false);
    // makePublic then makePrivate leaves isPublic=false
    dashboard.makePublic();
    dashboard.makePrivate();
    repo.findByPublicToken.mockResolvedValue(dashboard);
    const query = new GetDashboardByTokenQuery('stale-token');

    // Act & Assert
    await expect(handler.execute(query)).rejects.toThrow(NotFoundException);
  });
});

import { ListDashboardsHandler } from '../ListDashboards.handler';
import { ListDashboardsQuery } from '../../queries/ListDashboards.query';
import { IDashboardRepository } from '../../../domain/repositories/IDashboardRepository';
import { Dashboard } from '../../../domain/aggregates/Dashboard';
import { CacheService } from '@/shared/cache/cache.service';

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

function makeCacheService(): jest.Mocked<CacheService> {
  return {
    // Bypass cache by calling the factory function directly
    getOrSet: jest.fn((_key, factory) => factory()),
  } as unknown as jest.Mocked<CacheService>;
}

function makeDashboard(name: string, orgId = 'org-1') {
  return Dashboard.create({ organizationId: orgId, name, createdBy: 'user-1' });
}

describe('ListDashboardsHandler', () => {
  let repo: jest.Mocked<IDashboardRepository>;
  let cacheService: jest.Mocked<CacheService>;
  let handler: ListDashboardsHandler;

  beforeEach(() => {
    repo = makeRepo();
    cacheService = makeCacheService();
    handler = new ListDashboardsHandler(repo, cacheService);
  });

  it('should return paginated items with correct total', async () => {
    // Arrange
    const items = [makeDashboard('A'), makeDashboard('B'), makeDashboard('C')];
    repo.findByOrganization.mockResolvedValue({ items, total: 10 });
    const query = new ListDashboardsQuery('org-1', 1, 3);

    // Act
    const result = await handler.execute(query);

    // Assert
    expect(result.items).toHaveLength(3);
    expect(result.total).toBe(10);
    expect(result.page).toBe(1);
    expect(result.pageSize).toBe(3);
  });

  it('should calculate totalPages correctly', async () => {
    repo.findByOrganization.mockResolvedValue({ items: [], total: 47 });
    const query = new ListDashboardsQuery('org-1', 1, 10);
    const result = await handler.execute(query);
    expect(result.totalPages).toBe(5);
  });

  it('should map each dashboard to a list item DTO with widgetCount', async () => {
    const dashboard = makeDashboard('My Dash');
    repo.findByOrganization.mockResolvedValue({ items: [dashboard], total: 1 });
    const query = new ListDashboardsQuery('org-1', 1, 20);
    const result = await handler.execute(query);
    const item = result.items[0];
    expect(item.name).toBe('My Dash');
    expect(item.widgetCount).toBe(0);
    expect(item.organizationId).toBe('org-1');
  });

  it('should delegate to cacheService.getOrSet with a deterministic key', async () => {
    repo.findByOrganization.mockResolvedValue({ items: [], total: 0 });
    const query = new ListDashboardsQuery('org-1', 2, 20, ['infra'], undefined, undefined, 'cpu');
    await handler.execute(query);
    expect(cacheService.getOrSet).toHaveBeenCalledWith(
      'dashboard:list:org-1:2:20:cpu:',
      expect.any(Function),
      { ttl: 60 },
    );
  });

  it('should pass filter options to repository.findByOrganization', async () => {
    repo.findByOrganization.mockResolvedValue({ items: [], total: 0 });
    const query = new ListDashboardsQuery(
      'org-1',
      1,
      10,
      ['k8s'],
      true,
      false,
      'metrics',
      'user-42',
    );
    await handler.execute(query);
    expect(repo.findByOrganization).toHaveBeenCalledWith('org-1', {
      page: 1,
      pageSize: 10,
      tags: ['k8s'],
      isPublic: true,
      isFavorite: false,
      search: 'metrics',
      createdBy: 'user-42',
    });
  });

  it('should return totalPages of 0 when total is 0', async () => {
    repo.findByOrganization.mockResolvedValue({ items: [], total: 0 });
    const query = new ListDashboardsQuery('org-1', 1, 20);
    const result = await handler.execute(query);
    expect(result.totalPages).toBe(0);
  });

  it('should include list item fields like tags, isPublic, and isFavorite', async () => {
    const dashboard = makeDashboard('Tagged');
    repo.findByOrganization.mockResolvedValue({ items: [dashboard], total: 1 });
    const query = new ListDashboardsQuery('org-1', 1, 20);
    const result = await handler.execute(query);
    expect(result.items[0]).toMatchObject({
      isPublic: false,
      isFavorite: false,
      tags: [],
      version: 1,
    });
  });
});

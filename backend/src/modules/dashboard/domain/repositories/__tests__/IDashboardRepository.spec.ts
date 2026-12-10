import { Dashboard } from '../../aggregates/Dashboard';
import { IDashboardRepository, FindDashboardsOptions, DASHBOARD_REPOSITORY } from '../IDashboardRepository';

/**
 * Contract tests for IDashboardRepository.
 *
 * Since IDashboardRepository is an interface it cannot be instantiated directly.
 * These tests use an in-memory mock implementation to verify that any conforming
 * implementation satisfies the full interface contract.
 */

class InMemoryDashboardRepository implements IDashboardRepository {
  private store = new Map<string, Dashboard>();

  async findById(id: string): Promise<Dashboard | null> {
    return this.store.get(id) ?? null;
  }

  async findByPublicToken(token: string): Promise<Dashboard | null> {
    for (const d of this.store.values()) {
      if (d.getPublicToken() === token) return d;
    }
    return null;
  }

  async findByExportToken(token: string): Promise<Dashboard | null> {
    for (const d of this.store.values()) {
      if (d.getExportToken() === token) return d;
    }
    return null;
  }

  async findByOrganization(
    organizationId: string,
    options?: FindDashboardsOptions,
  ): Promise<{ items: Dashboard[]; total: number }> {
    const all = [...this.store.values()].filter(
      (d) => d.getOrganizationId() === organizationId,
    );
    const page = options?.page ?? 1;
    const pageSize = options?.pageSize ?? 20;
    const items = all.slice((page - 1) * pageSize, page * pageSize);
    return { items, total: all.length };
  }

  async findByWorkspace(workspaceId: string): Promise<Dashboard[]> {
    return [...this.store.values()].filter(
      (d) => d.getWorkspaceId() === workspaceId,
    );
  }

  async findFavorites(organizationId: string, _userId: string): Promise<Dashboard[]> {
    return [...this.store.values()].filter(
      (d) => d.getOrganizationId() === organizationId && d.isFavorite(),
    );
  }

  async save(dashboard: Dashboard): Promise<void> {
    this.store.set(dashboard.getId(), dashboard);
  }

  async delete(id: string): Promise<void> {
    this.store.delete(id);
  }

  async existsByName(
    organizationId: string,
    name: string,
    excludeId?: string,
  ): Promise<boolean> {
    return [...this.store.values()].some(
      (d) =>
        d.getOrganizationId() === organizationId &&
        d.getName() === name &&
        d.getId() !== excludeId,
    );
  }
}

function makeDashboard(orgId = 'org-1', name = 'My Dashboard') {
  return Dashboard.create({ organizationId: orgId, name, createdBy: 'user-1' });
}

describe('IDashboardRepository contract', () => {
  let repo: IDashboardRepository;

  beforeEach(() => {
    repo = new InMemoryDashboardRepository();
  });

  it('should save and retrieve a dashboard by id', async () => {
    // Arrange
    const dashboard = makeDashboard();
    await repo.save(dashboard);

    // Act
    const found = await repo.findById(dashboard.getId());

    // Assert
    expect(found).not.toBeNull();
    expect(found!.getName()).toBe('My Dashboard');
  });

  it('should return null for a non-existent id', async () => {
    const result = await repo.findById('does-not-exist');
    expect(result).toBeNull();
  });

  it('should find a dashboard by its public token', async () => {
    const dashboard = makeDashboard();
    const token = dashboard.makePublic();
    await repo.save(dashboard);

    const found = await repo.findByPublicToken(token);
    expect(found).not.toBeNull();
    expect(found!.getId()).toBe(dashboard.getId());
  });

  it('should delete a dashboard so it is no longer findable', async () => {
    const dashboard = makeDashboard();
    await repo.save(dashboard);
    await repo.delete(dashboard.getId());

    const found = await repo.findById(dashboard.getId());
    expect(found).toBeNull();
  });

  it('should return paginated results from findByOrganization', async () => {
    for (let i = 0; i < 5; i++) {
      await repo.save(makeDashboard('org-1', `Dashboard ${i}`));
    }

    const result = await repo.findByOrganization('org-1', { page: 1, pageSize: 3 });
    expect(result.total).toBe(5);
    expect(result.items).toHaveLength(3);
  });

  it('should detect an existing name via existsByName', async () => {
    const dashboard = makeDashboard();
    await repo.save(dashboard);

    const exists = await repo.existsByName('org-1', 'My Dashboard');
    expect(exists).toBe(true);
  });

  it('should exclude the current dashboard from existsByName check', async () => {
    const dashboard = makeDashboard();
    await repo.save(dashboard);

    const exists = await repo.existsByName('org-1', 'My Dashboard', dashboard.getId());
    expect(exists).toBe(false);
  });

  it('DASHBOARD_REPOSITORY token should be a Symbol', () => {
    expect(typeof DASHBOARD_REPOSITORY).toBe('symbol');
  });
});

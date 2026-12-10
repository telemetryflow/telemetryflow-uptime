import { Dashboard } from '../aggregates/Dashboard';

export const DASHBOARD_REPOSITORY = Symbol('DASHBOARD_REPOSITORY');

export interface FindDashboardsOptions {
  page?: number;
  pageSize?: number;
  tags?: string[];
  isPublic?: boolean;
  isFavorite?: boolean;
  search?: string;
  createdBy?: string;
}

export interface IDashboardRepository {
  findById(id: string): Promise<Dashboard | null>;
  findByPublicToken(token: string): Promise<Dashboard | null>;
  findByExportToken(token: string): Promise<Dashboard | null>;
  findByOrganization(
    organizationId: string,
    options?: FindDashboardsOptions,
  ): Promise<{ items: Dashboard[]; total: number }>;
  findByWorkspace(workspaceId: string): Promise<Dashboard[]>;
  findFavorites(organizationId: string, userId: string): Promise<Dashboard[]>;
  save(dashboard: Dashboard): Promise<void>;
  delete(id: string): Promise<void>;
  existsByName(organizationId: string, name: string, excludeId?: string): Promise<boolean>;
}

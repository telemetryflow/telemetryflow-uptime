import { RumApp } from '../aggregates/RumApp';

export interface RumAppListOptions {
  page?: number;
  pageSize?: number;
  isActive?: boolean;
  search?: string;
}

export interface PaginatedRumApps {
  items: RumApp[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/**
 * Persistence port for the RumApp aggregate (PostgreSQL). All reads are org-scoped
 * by the caller — the organization id is resolved from the JWT, never the request body.
 */
export interface IRumAppRepository {
  save(app: RumApp): Promise<void>;

  findById(id: string, organizationId: string): Promise<RumApp | null>;

  findByPublicKey(publicKey: string): Promise<RumApp | null>;

  findByName(name: string, organizationId: string): Promise<RumApp | null>;

  findByOrganization(
    organizationId: string,
    options?: RumAppListOptions,
  ): Promise<PaginatedRumApps>;

  existsByName(organizationId: string, name: string): Promise<boolean>;

  /** Soft delete (sets deleted_at); the aggregate carries the deletion state. */
  softDelete(id: string, organizationId: string): Promise<void>;
}

export const RUM_APP_REPOSITORY = Symbol('RUM_APP_REPOSITORY');

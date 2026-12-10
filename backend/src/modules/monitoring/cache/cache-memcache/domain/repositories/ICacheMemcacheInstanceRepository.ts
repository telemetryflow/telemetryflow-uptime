import { CacheInstance } from '../aggregates/CacheInstance';

export const CACHE_MEMCACHE_INSTANCE_REPOSITORY = Symbol('CACHE_MEMCACHE_INSTANCE_REPOSITORY');

/**
 * Repository interface for CacheInstance aggregate.
 * Implemented by TypeORM-backed infrastructure layer.
 */
export interface ICacheMemcacheInstanceRepository {
  /**
   * Find a single instance by ID within an organization.
   */
  findById(id: string, organizationId: string): Promise<CacheInstance | null>;

  /**
   * Find all instances belonging to an organization.
   */
  findByOrgId(organizationId: string): Promise<CacheInstance[]>;

  /**
   * All non-deleted instances across ALL organizations — candidates for
   * the per-minute connection health-check scheduler.
   */
  findAllActive(): Promise<CacheInstance[]>;

  /**
   * Find an instance by name within an organization.
   */
  findByName(
    organizationId: string,
    name: string,
  ): Promise<CacheInstance | null>;

  /**
   * Persist a new or updated aggregate.
   */
  save(instance: CacheInstance): Promise<CacheInstance>;

  /**
   * Soft-delete (deregister) an instance.
   */
  delete(id: string): Promise<void>;
}

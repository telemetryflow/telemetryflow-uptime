import { DatabaseInstance } from '../aggregates/DatabaseInstance';
import { InstanceStatusEnum } from '../value-objects/InstanceStatus';

export const DATABASE_INSTANCE_REPOSITORY = Symbol('DATABASE_INSTANCE_REPOSITORY');

/**
 * Repository interface for DatabaseInstance aggregate.
 * Implemented by TypeORM-backed infrastructure layer.
 */
export interface IDatabaseInstanceRepository {
  /**
   * Find a single instance by ID within an organization.
   */
  findById(id: string, organizationId: string): Promise<DatabaseInstance | null>;

  /**
   * Find all instances belonging to an organization.
   */
  findByOrgId(organizationId: string): Promise<DatabaseInstance[]>;

  /**
   * Find instances by their health status.
   */
  findByStatus(
    organizationId: string,
    status: InstanceStatusEnum,
  ): Promise<DatabaseInstance[]>;

  /**
   * Find an instance by name within an organization.
   */
  findByName(
    organizationId: string,
    name: string,
  ): Promise<DatabaseInstance | null>;

  /**
   * Persist a new or updated aggregate.
   */
  save(instance: DatabaseInstance): Promise<DatabaseInstance>;

  /**
   * Soft-delete (deregister) an instance.
   */
  delete(id: string): Promise<void>;
}

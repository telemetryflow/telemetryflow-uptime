import { NatsCoreInstance } from '../aggregates/NatsCoreInstance';

export const NATS_CORE_INSTANCE_REPOSITORY = Symbol('NATS_CORE_INSTANCE_REPOSITORY');

/**
 * Repository interface for NatsCoreInstance aggregate.
 * Implemented by TypeORM-backed infrastructure layer.
 */
export interface INatsCoreInstanceRepository {
  findById(id: string, organizationId: string): Promise<NatsCoreInstance | null>;
  findByOrgId(organizationId: string): Promise<NatsCoreInstance[]>;

  /**
   * All non-deleted instances across ALL organizations — candidates for
   * the per-minute connection health-check scheduler.
   */
  findAllActive(): Promise<NatsCoreInstance[]>;
  findByName(organizationId: string, name: string): Promise<NatsCoreInstance | null>;
  save(instance: NatsCoreInstance): Promise<NatsCoreInstance>;
  delete(id: string): Promise<void>;
}

import { NatsJetstreamInstance } from '../aggregates/NatsJetstreamInstance';

export const NATS_JETSTREAM_INSTANCE_REPOSITORY = Symbol('NATS_JETSTREAM_INSTANCE_REPOSITORY');

/**
 * Repository interface for NatsJetstreamInstance aggregate.
 * Implemented by TypeORM-backed infrastructure layer.
 */
export interface INatsJetstreamInstanceRepository {
  findById(id: string, organizationId: string): Promise<NatsJetstreamInstance | null>;
  findByOrgId(organizationId: string): Promise<NatsJetstreamInstance[]>;

  /**
   * All non-deleted instances across ALL organizations — candidates for
   * the per-minute connection health-check scheduler.
   */
  findAllActive(): Promise<NatsJetstreamInstance[]>;
  findByName(organizationId: string, name: string): Promise<NatsJetstreamInstance | null>;
  save(instance: NatsJetstreamInstance): Promise<NatsJetstreamInstance>;
  delete(id: string): Promise<void>;
}

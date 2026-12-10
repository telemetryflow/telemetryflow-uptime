import { QueueInstance } from '../aggregates/QueueInstance';

export const QUEUE_CONFLUENT_KAFKA_INSTANCE_REPOSITORY = Symbol('QUEUE_CONFLUENT_KAFKA_INSTANCE_REPOSITORY');

/**
 * Repository interface for QueueInstance aggregate (Confluent Kafka).
 * Implemented by TypeORM-backed infrastructure layer.
 */
export interface IQueueConfluentKafkaInstanceRepository {
  /**
   * Find a single instance by ID within an organization.
   */
  findById(id: string, organizationId: string): Promise<QueueInstance | null>;

  /**
   * Find all instances belonging to an organization.
   */
  findByOrgId(organizationId: string): Promise<QueueInstance[]>;

  /**
   * All non-deleted instances across ALL organizations — candidates for
   * the per-minute connection health-check scheduler.
   */
  findAllActive(): Promise<QueueInstance[]>;

  /**
   * Find an instance by name within an organization.
   */
  findByName(
    organizationId: string,
    name: string,
  ): Promise<QueueInstance | null>;

  /**
   * Persist a new or updated aggregate.
   */
  save(instance: QueueInstance): Promise<QueueInstance>;

  /**
   * Soft-delete (deregister) an instance.
   */
  delete(id: string): Promise<void>;
}

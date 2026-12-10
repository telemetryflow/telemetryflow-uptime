/**
 * QueueInventoryItem — read-model aggregate
 *
 * Represents a unified view of a single queue instance sourced from any of the
 * queue sub-modules (Kafka, Confluent Kafka, RabbitMQ, NATS Core, NATS JetStream).
 * This aggregate is read-only: no state mutations or domain events. It is populated
 * exclusively by the QueueInventoryService, which merges the concrete repositories.
 */
export type QueueEngineType =
  | 'kafka'
  | 'confluent-kafka'
  | 'rabbitmq'
  | 'nats-core'
  | 'nats-jetstream';

export type QueueStatus = 'unknown' | 'healthy' | 'degraded' | 'unreachable';

export class QueueInventoryItem {
  readonly id: string;
  readonly name: string;
  readonly type: QueueEngineType;
  readonly host: string;
  readonly port: number;
  readonly status: QueueStatus;
  readonly lastSeenAt?: Date;
  readonly metadata?: Record<string, unknown>;
  readonly createdAt?: Date;
  readonly updatedAt?: Date;
  readonly organizationId: string;

  private constructor(props: {
    id: string;
    name: string;
    type: QueueEngineType;
    host: string;
    port: number;
    status: QueueStatus;
    lastSeenAt?: Date;
    metadata?: Record<string, unknown>;
    createdAt?: Date;
    updatedAt?: Date;
    organizationId: string;
  }) {
    this.id = props.id;
    this.name = props.name;
    this.type = props.type;
    this.host = props.host;
    this.port = props.port;
    this.status = props.status;
    this.lastSeenAt = props.lastSeenAt;
    this.metadata = props.metadata;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.organizationId = props.organizationId;
  }

  /**
   * Construct a QueueInventoryItem from raw repository data.
   * The type discriminator is provided by the caller (inventory service).
   */
  static from(props: {
    id: string | { toString(): string };
    name: string;
    type: QueueEngineType;
    host: string;
    port: number;
    status?: string;
    lastSeenAt?: Date;
    metadata?: Record<string, unknown>;
    createdAt?: Date;
    updatedAt?: Date;
    organizationId: string;
  }): QueueInventoryItem {
    return new QueueInventoryItem({
      id: typeof props.id === 'object' ? props.id.toString() : props.id,
      name: props.name,
      type: props.type,
      host: props.host,
      port: props.port,
      status: (props.status ?? 'unknown') as QueueStatus,
      lastSeenAt: props.lastSeenAt,
      metadata: props.metadata,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      organizationId: props.organizationId,
    });
  }

  // ---------------------------------------------------------------------------
  // Query helpers
  // ---------------------------------------------------------------------------

  isHealthy(): boolean {
    return this.status === 'healthy';
  }

  isStale(thresholdMs: number): boolean {
    if (!this.lastSeenAt) return true;
    return Date.now() - this.lastSeenAt.getTime() > thresholdMs;
  }

  /**
   * Returns true for NATS-family queue types.
   */
  isNats(): boolean {
    return this.type === 'nats-core' || this.type === 'nats-jetstream';
  }

  /**
   * Returns true for Kafka-family queue types.
   */
  isKafka(): boolean {
    return this.type === 'kafka' || this.type === 'confluent-kafka';
  }
}

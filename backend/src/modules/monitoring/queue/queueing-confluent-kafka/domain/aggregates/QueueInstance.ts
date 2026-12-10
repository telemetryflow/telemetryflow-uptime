import { InstanceId } from '../value-objects/InstanceId';

export type QueueStatus =
  | 'unknown'
  | 'healthy'
  | 'degraded'
  | 'unreachable';

export interface ConnectionConfigProps {
  host: string;
  port: number;
  password?: string;
  username?: string;
  tlsEnabled?: boolean;
  bootstrapServers?: Array<{ host: string; port: number }>;
  schemaRegistryUrl?: string;
  saslMechanism?: string;
  apiKey?: string;
  apiSecret?: string;
  [key: string]: unknown;
}

/**
 * QueueInstance Aggregate Root
 *
 * Central aggregate for a monitored Confluent Kafka queueing instance.
 * Encapsulates connection configuration, health status, and lifecycle
 * transitions. All state changes raise domain events.
 */
export class QueueInstance {
  private domainEvents: unknown[] = [];

  readonly id: InstanceId;
  readonly organizationId: string;
  readonly workspaceId?: string;
  readonly tenantId?: string;

  name: string;
  type: string;
  host: string;
  port: number;
  status: QueueStatus;
  connectionConfig: ConnectionConfigProps;
  lastSeenAt?: Date;
  metadata?: Record<string, unknown>;

  readonly createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;

  private constructor(props: {
    id: InstanceId;
    name: string;
    type: string;
    host: string;
    port: number;
    status: QueueStatus;
    connectionConfig: ConnectionConfigProps;
    lastSeenAt?: Date;
    metadata?: Record<string, unknown>;
    organizationId: string;
    workspaceId?: string;
    tenantId?: string;
    createdAt?: Date;
    updatedAt?: Date;
    deletedAt?: Date;
  }) {
    this.id = props.id;
    this.name = props.name;
    this.type = props.type;
    this.host = props.host;
    this.port = props.port;
    this.status = props.status;
    this.connectionConfig = props.connectionConfig;
    this.lastSeenAt = props.lastSeenAt;
    this.metadata = props.metadata;
    this.organizationId = props.organizationId;
    this.workspaceId = props.workspaceId;
    this.tenantId = props.tenantId;
    this.createdAt = props.createdAt ?? new Date();
    this.updatedAt = props.updatedAt ?? new Date();
    this.deletedAt = props.deletedAt;
  }

  // ---------------------------------------------------------------------------
  // Factory
  // ---------------------------------------------------------------------------

  /**
   * Register a new Confluent Kafka queueing instance.
   */
  static register(params: {
    name: string;
    connectionConfig: ConnectionConfigProps;
    organizationId: string;
    workspaceId?: string;
    tenantId?: string;
    metadata?: Record<string, unknown>;
  }): QueueInstance {
    const instance = new QueueInstance({
      id: InstanceId.generate(),
      name: params.name,
      type: 'confluent-kafka',
      host: params.connectionConfig.host,
      port: params.connectionConfig.port,
      status: 'unknown',
      connectionConfig: params.connectionConfig,
      organizationId: params.organizationId,
      workspaceId: params.workspaceId,
      tenantId: params.tenantId,
      metadata: params.metadata,
    });

    instance.addDomainEvent({
      eventName: 'QueueConfluentKafkaInstanceRegistered',
      instanceId: instance.id.toString(),
      organizationId: instance.organizationId,
      name: instance.name,
      host: instance.host,
      port: instance.port,
    });

    return instance;
  }

  // ---------------------------------------------------------------------------
  // Reconstitution (from persistence)
  // ---------------------------------------------------------------------------

  /**
   * Reconstitute a QueueInstance from persistence data.
   * Does NOT raise events.
   */
  static reconstitute(props: {
    id: string;
    name: string;
    type: string;
    host: string;
    port: number;
    status: string;
    connectionConfig: Record<string, unknown>;
    lastSeenAt?: Date;
    metadata?: Record<string, unknown>;
    organizationId: string;
    workspaceId?: string;
    tenantId?: string;
    createdAt?: Date;
    updatedAt?: Date;
    deletedAt?: Date;
  }): QueueInstance {
    return new QueueInstance({
      id: InstanceId.fromString(props.id),
      name: props.name,
      type: props.type,
      host: props.host,
      port: props.port,
      status: props.status as QueueStatus,
      connectionConfig: props.connectionConfig as ConnectionConfigProps,
      lastSeenAt: props.lastSeenAt,
      metadata: props.metadata,
      organizationId: props.organizationId,
      workspaceId: props.workspaceId,
      tenantId: props.tenantId,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
  }

  // ---------------------------------------------------------------------------
  // Behavior
  // ---------------------------------------------------------------------------

  updateConfig(params: {
    connectionConfig?: ConnectionConfigProps;
    name?: string;
  }): void {
    if (params.name) {
      this.name = params.name;
    }
    if (params.connectionConfig) {
      this.connectionConfig = params.connectionConfig;
      this.host = params.connectionConfig.host;
      this.port = params.connectionConfig.port;
    }
    this.updatedAt = new Date();
  }

  updateStatus(newStatus: QueueStatus): void {
    const previousStatus = this.status;
    if (previousStatus === newStatus) return;

    this.status = newStatus;
    this.updatedAt = new Date();

    this.addDomainEvent({
      eventName: 'QueueConfluentKafkaInstanceStatusChanged',
      instanceId: this.id.toString(),
      organizationId: this.organizationId,
      previousStatus,
      newStatus,
    });
  }

  updateLastSeen(timestamp?: Date): void {
    this.lastSeenAt = timestamp ?? new Date();
    this.updatedAt = new Date();
  }

  deregister(): void {
    this.deletedAt = new Date();
    this.updatedAt = new Date();

    this.addDomainEvent({
      eventName: 'QueueConfluentKafkaInstanceDeregistered',
      instanceId: this.id.toString(),
      organizationId: this.organizationId,
      name: this.name,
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

  isDeregistered(): boolean {
    return this.deletedAt !== undefined && this.deletedAt !== null;
  }

  // ---------------------------------------------------------------------------
  // Domain Events
  // ---------------------------------------------------------------------------

  private addDomainEvent(event: unknown): void {
    this.domainEvents.push(event);
  }

  getDomainEvents(): unknown[] {
    return [...this.domainEvents];
  }

  clearDomainEvents(): void {
    this.domainEvents = [];
  }
}

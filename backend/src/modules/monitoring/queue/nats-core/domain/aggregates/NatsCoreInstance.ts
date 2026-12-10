import { InstanceId } from '../value-objects/InstanceId';

export type NatsCoreStatus = 'unknown' | 'healthy' | 'degraded' | 'unreachable';

export interface NatsCoreConnectionConfig {
  host: string;
  port: number;
  monitorPort?: number;
  username?: string;
  password?: string;
  tlsEnabled?: boolean;
  clusterSize?: number;
  jetstreamEnabled?: boolean;
  [key: string]: unknown;
}

/**
 * NatsCoreInstance Aggregate Root
 *
 * Represents a monitored NATS Core messaging server instance. Tracks
 * connection configuration, active connections, subscription count,
 * and routes. All state transitions raise domain events.
 */
export class NatsCoreInstance {
  private domainEvents: unknown[] = [];

  readonly id: InstanceId;
  readonly organizationId: string;
  readonly workspaceId?: string;
  readonly tenantId?: string;

  name: string;
  type: string;
  host: string;
  port: number;
  status: NatsCoreStatus;
  connectionConfig: NatsCoreConnectionConfig;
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
    status: NatsCoreStatus;
    connectionConfig: NatsCoreConnectionConfig;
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

  static register(params: {
    name: string;
    connectionConfig: NatsCoreConnectionConfig;
    organizationId: string;
    workspaceId?: string;
    tenantId?: string;
    metadata?: Record<string, unknown>;
  }): NatsCoreInstance {
    const instance = new NatsCoreInstance({
      id: InstanceId.generate(),
      name: params.name,
      type: 'nats-core',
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
      eventName: 'NatsCoreInstanceRegistered',
      instanceId: instance.id.toString(),
      organizationId: instance.organizationId,
      name: instance.name,
      host: instance.host,
      port: instance.port,
    });

    return instance;
  }

  // ---------------------------------------------------------------------------
  // Reconstitution
  // ---------------------------------------------------------------------------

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
  }): NatsCoreInstance {
    return new NatsCoreInstance({
      id: InstanceId.fromString(props.id),
      name: props.name,
      type: props.type,
      host: props.host,
      port: props.port,
      status: props.status as NatsCoreStatus,
      connectionConfig: props.connectionConfig as NatsCoreConnectionConfig,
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
    connectionConfig?: NatsCoreConnectionConfig;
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

  updateStatus(newStatus: NatsCoreStatus): void {
    const previousStatus = this.status;
    if (previousStatus === newStatus) return;

    this.status = newStatus;
    this.updatedAt = new Date();

    this.addDomainEvent({
      eventName: 'NatsCoreInstanceStatusChanged',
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
      eventName: 'NatsCoreInstanceDeregistered',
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

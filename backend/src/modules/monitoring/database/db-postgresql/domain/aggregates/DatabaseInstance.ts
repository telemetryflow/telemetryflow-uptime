import { InstanceId } from '../value-objects/InstanceId';
import { ConnectionConfig, ConnectionConfigProps } from '../value-objects/ConnectionConfig';
import { CollectionConfig, CollectionConfigProps } from '../value-objects/CollectionConfig';
import { InstanceStatus, InstanceStatusEnum } from '../value-objects/InstanceStatus';
import { InstanceRegisteredEvent } from '../events/InstanceRegistered.event';
import { InstanceDeregisteredEvent } from '../events/InstanceDeregistered.event';
import { InstanceStatusChangedEvent } from '../events/InstanceStatusChanged.event';
import { InstanceUnhealthyEvent } from '../events/InstanceUnhealthy.event';

/**
 * DatabaseInstance Aggregate Root
 *
 * Central aggregate for a monitored PostgreSQL database instance.
 * Encapsulates connection configuration, collection settings, health status,
 * and lifecycle transitions. All state changes raise domain events.
 */
export class DatabaseInstance {
  private domainEvents: unknown[] = [];

  readonly id: InstanceId;
  readonly organizationId: string;
  readonly workspaceId?: string;
  readonly tenantId?: string;

  name: string;
  displayName?: string;
  type: string;
  version?: string;
  provider?: string;
  region?: string;

  connectionConfig: ConnectionConfig;
  collectionConfig: CollectionConfig;
  status: InstanceStatus;
  lastSeenAt?: Date;
  metadata?: Record<string, unknown>;

  readonly createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;

  private constructor(props: {
    id: InstanceId;
    name: string;
    displayName?: string;
    type: string;
    version?: string;
    provider?: string;
    region?: string;
    connectionConfig: ConnectionConfig;
    collectionConfig: CollectionConfig;
    status: InstanceStatus;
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
    this.displayName = props.displayName;
    this.type = props.type;
    this.version = props.version;
    this.provider = props.provider;
    this.region = props.region;
    this.connectionConfig = props.connectionConfig;
    this.collectionConfig = props.collectionConfig;
    this.status = props.status;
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
   * Register a new database instance.
   * Raises InstanceRegisteredEvent.
   */
  static register(params: {
    name: string;
    connectionConfig: ConnectionConfigProps;
    collectionConfig?: Partial<CollectionConfigProps>;
    organizationId: string;
    workspaceId?: string;
    tenantId?: string;
    displayName?: string;
    provider?: string;
    region?: string;
  }): DatabaseInstance {
    const instance = new DatabaseInstance({
      id: InstanceId.generate(),
      name: params.name,
      displayName: params.displayName,
      type: 'postgresql',
      provider: params.provider,
      region: params.region,
      connectionConfig: new ConnectionConfig(params.connectionConfig),
      collectionConfig: new CollectionConfig(params.collectionConfig),
      status: InstanceStatus.UNKNOWN,
      organizationId: params.organizationId,
      workspaceId: params.workspaceId,
      tenantId: params.tenantId,
    });

    instance.addDomainEvent(
      new InstanceRegisteredEvent(
        instance.id.toString(),
        instance.organizationId,
        instance.name,
        instance.connectionConfig.host,
        instance.connectionConfig.port,
      ),
    );

    return instance;
  }

  // ---------------------------------------------------------------------------
  // Reconstitution (from persistence)
  // ---------------------------------------------------------------------------

  /**
   * Reconstitute a DatabaseInstance from persistence data.
   * Does NOT raise events.
   */
  static reconstitute(props: {
    id: string;
    name: string;
    displayName?: string;
    type: string;
    version?: string;
    provider?: string;
    region?: string;
    connectionConfig: Record<string, unknown>;
    collectionConfig: Record<string, unknown>;
    status: string;
    lastSeenAt?: Date;
    metadata?: Record<string, unknown>;
    organizationId: string;
    workspaceId?: string;
    tenantId?: string;
    createdAt?: Date;
    updatedAt?: Date;
    deletedAt?: Date;
  }): DatabaseInstance {
    return new DatabaseInstance({
      id: InstanceId.fromString(props.id),
      name: props.name,
      displayName: props.displayName,
      type: props.type,
      version: props.version,
      provider: props.provider,
      region: props.region,
      connectionConfig: ConnectionConfig.fromObject(props.connectionConfig),
      collectionConfig: CollectionConfig.fromObject(props.collectionConfig),
      status: InstanceStatus.fromString(props.status),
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

  /**
   * Update connection and/or collection configuration.
   */
  updateConfig(params: {
    connectionConfig?: ConnectionConfigProps;
    collectionConfig?: Partial<CollectionConfigProps>;
  }): void {
    if (params.connectionConfig) {
      this.connectionConfig = new ConnectionConfig(params.connectionConfig);
    }
    if (params.collectionConfig) {
      this.collectionConfig = new CollectionConfig(params.collectionConfig);
    }
    this.updatedAt = new Date();
  }

  /**
   * Update the health status of the instance.
   * Raises InstanceStatusChangedEvent and InstanceUnhealthyEvent as needed.
   */
  updateStatus(newStatus: InstanceStatus): void {
    const previousStatus = this.status;
    if (previousStatus.equals(newStatus)) return;

    this.status = newStatus;
    this.updatedAt = new Date();

    this.addDomainEvent(
      new InstanceStatusChangedEvent(
        this.id.toString(),
        this.organizationId,
        previousStatus.toString(),
        newStatus.toString(),
      ),
    );

    if (!newStatus.isOperational()) {
      this.addDomainEvent(
        new InstanceUnhealthyEvent(
          this.id.toString(),
          this.organizationId,
          newStatus.toString(),
        ),
      );
    }
  }

  /**
   * Update the last-seen timestamp (typically from a successful collection cycle).
   */
  updateLastSeen(timestamp?: Date): void {
    this.lastSeenAt = timestamp ?? new Date();
    this.updatedAt = new Date();
  }

  /**
   * Soft-delete (deregister) this instance.
   * Raises InstanceDeregisteredEvent.
   */
  deregister(): void {
    this.deletedAt = new Date();
    this.updatedAt = new Date();

    this.addDomainEvent(
      new InstanceDeregisteredEvent(
        this.id.toString(),
        this.organizationId,
        this.name,
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // Query helpers
  // ---------------------------------------------------------------------------

  isHealthy(): boolean {
    return this.status.equals(InstanceStatus.HEALTHY);
  }

  /**
   * Whether the instance has not reported within the given threshold.
   */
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

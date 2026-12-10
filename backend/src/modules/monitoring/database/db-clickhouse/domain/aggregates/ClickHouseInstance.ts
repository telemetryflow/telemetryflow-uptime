import { InstanceId } from "../value-objects/InstanceId";
import { InstanceStatus } from "../value-objects/InstanceStatus";
import { ConnectionConfig } from "../value-objects/ConnectionConfig";
import { InstanceRegisteredEvent } from "../events/InstanceRegistered.event";
import { InstanceDeregisteredEvent } from "../events/InstanceDeregistered.event";
import { InstanceStatusChangedEvent } from "../events/InstanceStatusChanged.event";

export class ClickHouseInstance {
  id: InstanceId;
  name: string;
  connectionConfig: ConnectionConfig;
  version: string | null = null;
  status: InstanceStatus = InstanceStatus.UNKNOWN;
  lastSeenAt: Date | null = null;
  metadata: Record<string, unknown> = {};
  organizationId: string;
  workspaceId: string | null = null;
  tenantId: string | null = null;
  createdAt = new Date();
  updatedAt = new Date();
  deletedAt: Date | null = null;

  private domainEvents: any[] = [];

  private constructor() {}

  static register(props: RegisterClickHouseInstanceProps): ClickHouseInstance {
    const instance = new ClickHouseInstance();
    instance.id = new InstanceId(props.id);
    instance.name = props.name;
    instance.connectionConfig = new ConnectionConfig(
      props.host,
      props.httpPort,
      props.nativePort,
      props.clusterName,
    );
    instance.metadata = props.metadata ?? {};
    instance.organizationId = props.organizationId;
    instance.workspaceId = props.workspaceId ?? null;
    instance.tenantId = props.tenantId ?? null;
    instance.status = InstanceStatus.UNKNOWN;
    instance.domainEvents.push(
      new InstanceRegisteredEvent(props.id, props.name, props.organizationId),
    );
    return instance;
  }

  update(props: Partial<UpdateClickHouseInstanceProps>): void {
    if (props.name !== undefined) this.name = props.name;
    if (
      props.host !== undefined ||
      props.httpPort !== undefined ||
      props.nativePort !== undefined ||
      props.clusterName !== undefined
    ) {
      this.connectionConfig = new ConnectionConfig(
        props.host ?? this.connectionConfig.host,
        props.httpPort ?? this.connectionConfig.httpPort,
        props.nativePort ?? this.connectionConfig.nativePort,
        props.clusterName ?? this.connectionConfig.clusterName,
      );
    }
    if (props.metadata !== undefined) this.metadata = props.metadata;
    this.updatedAt = new Date();
  }

  markHealthy(version?: string): void {
    const oldStatus = this.status;
    this.status = InstanceStatus.HEALTHY;
    this.lastSeenAt = new Date();
    if (version) this.version = version;
    this.updatedAt = new Date();
    if (oldStatus !== InstanceStatus.HEALTHY) {
      this.domainEvents.push(
        new InstanceStatusChangedEvent(
          this.id.getValue(),
          oldStatus,
          InstanceStatus.HEALTHY,
          this.organizationId,
        ),
      );
    }
  }

  markDegraded(): void {
    const oldStatus = this.status;
    this.status = InstanceStatus.DEGRADED;
    this.updatedAt = new Date();
    if (oldStatus !== InstanceStatus.DEGRADED) {
      this.domainEvents.push(
        new InstanceStatusChangedEvent(
          this.id.getValue(),
          oldStatus,
          InstanceStatus.DEGRADED,
          this.organizationId,
        ),
      );
    }
  }

  markUnreachable(): void {
    const oldStatus = this.status;
    this.status = InstanceStatus.UNREACHABLE;
    this.updatedAt = new Date();
    if (oldStatus !== InstanceStatus.UNREACHABLE) {
      this.domainEvents.push(
        new InstanceStatusChangedEvent(
          this.id.getValue(),
          oldStatus,
          InstanceStatus.UNREACHABLE,
          this.organizationId,
        ),
      );
    }
  }

  deregister(): void {
    this.deletedAt = new Date();
    this.updatedAt = new Date();
    this.domainEvents.push(
      new InstanceDeregisteredEvent(this.id.getValue(), this.organizationId),
    );
  }

  getDomainEvents(): any[] {
    return [...this.domainEvents];
  }
  clearDomainEvents(): void {
    this.domainEvents = [];
  }
}

export interface RegisterClickHouseInstanceProps {
  id: string;
  name: string;
  host: string;
  httpPort?: number;
  nativePort?: number;
  clusterName?: string;
  metadata?: Record<string, unknown>;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
}

export interface UpdateClickHouseInstanceProps {
  name?: string;
  host?: string;
  httpPort?: number;
  nativePort?: number;
  clusterName?: string;
  metadata?: Record<string, unknown>;
}

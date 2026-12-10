import { InstanceId } from '../value-objects/InstanceId';
import { DatabaseType } from '../value-objects/DatabaseType';
import { InstanceStatus } from '../value-objects/InstanceStatus';
import { ConnectionConfig } from '../value-objects/ConnectionConfig';
import { InstanceRegisteredEvent } from '../events/InstanceRegistered.event';
import { InstanceDeregisteredEvent } from '../events/InstanceDeregistered.event';
import { InstanceStatusChangedEvent } from '../events/InstanceStatusChanged.event';

export class DatabaseInstance {
  id: InstanceId;
  name: string;
  displayName: string;
  type: DatabaseType;
  connectionConfig: ConnectionConfig;
  username: string;
  version: string | null = null;
  flavor: string | null = null;
  status: InstanceStatus = InstanceStatus.UNKNOWN;
  lastSeenAt: Date | null = null;
  tags: Record<string, string> = {};
  collectionIntervalSeconds = 15;
  queryAnalyticsEnabled = true;
  schemaMonitoringEnabled = true;
  includeDatabases: string[] = [];
  excludeDatabases: string[] = [];
  organizationId: string;
  workspaceId: string | null = null;
  tenantId: string | null = null;
  createdAt = new Date();
  updatedAt = new Date();
  deletedAt: Date | null = null;

  private domainEvents: any[] = [];

  private constructor() {}

  static register(props: RegisterInstanceProps): DatabaseInstance {
    const instance = new DatabaseInstance();
    instance.id = new InstanceId(props.id);
    instance.name = props.name;
    instance.displayName = props.displayName ?? props.name;
    instance.type = props.type;
    instance.connectionConfig = new ConnectionConfig(props.host, props.port, props.tlsEnabled, props.databaseName);
    instance.username = props.username;
    instance.tags = props.tags ?? {};
    instance.collectionIntervalSeconds = props.collectionIntervalSeconds ?? 15;
    instance.queryAnalyticsEnabled = props.queryAnalyticsEnabled ?? true;
    instance.schemaMonitoringEnabled = props.schemaMonitoringEnabled ?? true;
    instance.includeDatabases = props.includeDatabases ?? [];
    instance.excludeDatabases = props.excludeDatabases ?? [];
    instance.organizationId = props.organizationId;
    instance.workspaceId = props.workspaceId ?? null;
    instance.tenantId = props.tenantId ?? null;
    instance.status = InstanceStatus.UNKNOWN;
    instance.domainEvents.push(new InstanceRegisteredEvent(props.id, props.name, props.type, props.organizationId));
    return instance;
  }

  update(props: Partial<UpdateInstanceProps>): void {
    if (props.name !== undefined) this.name = props.name;
    if (props.displayName !== undefined) this.displayName = props.displayName;
    if (props.host !== undefined || props.port !== undefined) {
      this.connectionConfig = new ConnectionConfig(
        props.host ?? this.connectionConfig.host,
        props.port ?? this.connectionConfig.port,
        props.tlsEnabled ?? this.connectionConfig.tlsEnabled,
        props.databaseName ?? this.connectionConfig.databaseName,
      );
    }
    if (props.username !== undefined) this.username = props.username;
    if (props.tags !== undefined) this.tags = props.tags;
    if (props.collectionIntervalSeconds !== undefined) this.collectionIntervalSeconds = props.collectionIntervalSeconds;
    if (props.queryAnalyticsEnabled !== undefined) this.queryAnalyticsEnabled = props.queryAnalyticsEnabled;
    if (props.schemaMonitoringEnabled !== undefined) this.schemaMonitoringEnabled = props.schemaMonitoringEnabled;
    if (props.includeDatabases !== undefined) this.includeDatabases = props.includeDatabases;
    if (props.excludeDatabases !== undefined) this.excludeDatabases = props.excludeDatabases;
    this.updatedAt = new Date();
  }

  markOnline(version?: string, flavor?: string): void {
    const oldStatus = this.status;
    this.status = InstanceStatus.ONLINE;
    this.lastSeenAt = new Date();
    if (version) this.version = version;
    if (flavor) this.flavor = flavor;
    this.updatedAt = new Date();
    if (oldStatus !== InstanceStatus.ONLINE) {
      this.domainEvents.push(new InstanceStatusChangedEvent(this.id.getValue(), oldStatus, InstanceStatus.ONLINE, this.organizationId));
    }
  }

  markOffline(): void {
    const oldStatus = this.status;
    this.status = InstanceStatus.OFFLINE;
    this.updatedAt = new Date();
    this.domainEvents.push(new InstanceStatusChangedEvent(this.id.getValue(), oldStatus, InstanceStatus.OFFLINE, this.organizationId));
  }

  markDegraded(): void {
    const oldStatus = this.status;
    this.status = InstanceStatus.DEGRADED;
    this.updatedAt = new Date();
    this.domainEvents.push(new InstanceStatusChangedEvent(this.id.getValue(), oldStatus, InstanceStatus.DEGRADED, this.organizationId));
  }

  deregister(): void {
    this.deletedAt = new Date();
    this.updatedAt = new Date();
    this.domainEvents.push(new InstanceDeregisteredEvent(this.id.getValue(), this.organizationId));
  }

  getDomainEvents(): any[] { return [...this.domainEvents]; }
  clearDomainEvents(): void { this.domainEvents = []; }
}

export interface RegisterInstanceProps {
  id: string;
  name: string;
  displayName?: string;
  type: DatabaseType;
  host: string;
  port: number;
  username: string;
  tlsEnabled?: boolean;
  databaseName?: string;
  tags?: Record<string, string>;
  collectionIntervalSeconds?: number;
  queryAnalyticsEnabled?: boolean;
  schemaMonitoringEnabled?: boolean;
  includeDatabases?: string[];
  excludeDatabases?: string[];
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
}

export interface UpdateInstanceProps {
  name?: string;
  displayName?: string;
  host?: string;
  port?: number;
  username?: string;
  tlsEnabled?: boolean;
  databaseName?: string;
  tags?: Record<string, string>;
  collectionIntervalSeconds?: number;
  queryAnalyticsEnabled?: boolean;
  schemaMonitoringEnabled?: boolean;
  includeDatabases?: string[];
  excludeDatabases?: string[];
}

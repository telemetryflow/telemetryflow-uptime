import { TsdbInstanceId } from "../value-objects/TsdbInstanceId";
import { InstanceStatus } from "../value-objects/InstanceStatus";
import { TsdbInstanceRegisteredEvent } from "../events/TsdbInstanceRegistered.event";
import { TsdbInstanceStatusChangedEvent } from "../events/TsdbInstanceStatusChanged.event";
import { HypertableSnapshot } from "../entities/HypertableSnapshot";
import { JobSnapshot } from "../entities/JobSnapshot";

export class TsdbInstance {
  id: TsdbInstanceId;
  name: string;
  host: string;
  port: number;
  databaseName: string;
  pgVersion: string | null = null;
  tsdbVersion: string | null = null;
  status: InstanceStatus = InstanceStatus.UNKNOWN;
  isDistributed: boolean = false;
  lastSeenAt: Date | null = null;
  tags: Record<string, string> = {};
  organizationId: string;
  workspaceId: string | null = null;
  tenantId: string | null = null;
  createdAt = new Date();
  updatedAt = new Date();
  deletedAt: Date | null = null;

  hypertableSnapshots: HypertableSnapshot[] = [];
  jobSnapshots: JobSnapshot[] = [];

  private domainEvents: any[] = [];

  private constructor() {}

  static register(props: RegisterTsdbInstanceProps): TsdbInstance {
    const instance = new TsdbInstance();
    instance.id = new TsdbInstanceId(props.id);
    instance.name = props.name;
    instance.host = props.host;
    instance.port = props.port ?? 5432;
    instance.databaseName = props.databaseName;
    instance.pgVersion = props.pgVersion ?? null;
    instance.tsdbVersion = props.tsdbVersion ?? null;
    instance.isDistributed = props.isDistributed ?? false;
    instance.tags = props.tags ?? {};
    instance.organizationId = props.organizationId;
    instance.workspaceId = props.workspaceId ?? null;
    instance.tenantId = props.tenantId ?? null;
    instance.status = InstanceStatus.UNKNOWN;
    instance.domainEvents.push(
      new TsdbInstanceRegisteredEvent(props.id, props.name, props.organizationId),
    );
    return instance;
  }

  update(props: Partial<UpdateTsdbInstanceProps>): void {
    if (props.name !== undefined) this.name = props.name;
    if (props.host !== undefined) this.host = props.host;
    if (props.port !== undefined) this.port = props.port;
    if (props.databaseName !== undefined) this.databaseName = props.databaseName;
    if (props.pgVersion !== undefined) this.pgVersion = props.pgVersion;
    if (props.tsdbVersion !== undefined) this.tsdbVersion = props.tsdbVersion;
    if (props.isDistributed !== undefined) this.isDistributed = props.isDistributed;
    if (props.tags !== undefined) this.tags = props.tags;
    this.updatedAt = new Date();
  }

  markHealthy(pgVersion?: string, tsdbVersion?: string): void {
    const oldStatus = this.status;
    this.status = InstanceStatus.HEALTHY;
    this.lastSeenAt = new Date();
    if (pgVersion) this.pgVersion = pgVersion;
    if (tsdbVersion) this.tsdbVersion = tsdbVersion;
    this.updatedAt = new Date();
    if (oldStatus !== InstanceStatus.HEALTHY) {
      this.domainEvents.push(
        new TsdbInstanceStatusChangedEvent(
          this.id.getValue(),
          oldStatus,
          InstanceStatus.HEALTHY,
          this.organizationId,
        ),
      );
    }
  }

  markWarning(): void {
    const oldStatus = this.status;
    this.status = InstanceStatus.WARNING;
    this.updatedAt = new Date();
    if (oldStatus !== InstanceStatus.WARNING) {
      this.domainEvents.push(
        new TsdbInstanceStatusChangedEvent(
          this.id.getValue(),
          oldStatus,
          InstanceStatus.WARNING,
          this.organizationId,
        ),
      );
    }
  }

  markCritical(): void {
    const oldStatus = this.status;
    this.status = InstanceStatus.CRITICAL;
    this.updatedAt = new Date();
    if (oldStatus !== InstanceStatus.CRITICAL) {
      this.domainEvents.push(
        new TsdbInstanceStatusChangedEvent(
          this.id.getValue(),
          oldStatus,
          InstanceStatus.CRITICAL,
          this.organizationId,
        ),
      );
    }
  }

  markOffline(): void {
    const oldStatus = this.status;
    this.status = InstanceStatus.OFFLINE;
    this.updatedAt = new Date();
    if (oldStatus !== InstanceStatus.OFFLINE) {
      this.domainEvents.push(
        new TsdbInstanceStatusChangedEvent(
          this.id.getValue(),
          oldStatus,
          InstanceStatus.OFFLINE,
          this.organizationId,
        ),
      );
    }
  }

  deregister(): void {
    this.deletedAt = new Date();
    this.updatedAt = new Date();
  }

  getDomainEvents(): any[] {
    return [...this.domainEvents];
  }
  clearDomainEvents(): void {
    this.domainEvents = [];
  }
}

export interface RegisterTsdbInstanceProps {
  id: string;
  name: string;
  host: string;
  port?: number;
  databaseName: string;
  pgVersion?: string;
  tsdbVersion?: string;
  isDistributed?: boolean;
  tags?: Record<string, string>;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
}

export interface UpdateTsdbInstanceProps {
  name?: string;
  host?: string;
  port?: number;
  databaseName?: string;
  pgVersion?: string;
  tsdbVersion?: string;
  isDistributed?: boolean;
  tags?: Record<string, string>;
}

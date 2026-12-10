import { AggregateRoot } from "@/shared/domain/base/AggregateRoot";
import {
  AgentId,
  AgentType,
  AgentTypeEnum,
  AgentStatus,
  AgentStatusEnum,
} from "../value-objects";
import {
  AgentRegisteredEvent,
  AgentHealthUpdatedEvent,
  AgentDeregisteredEvent,
} from "../events";

export interface AgentProps {
  id: AgentId;
  name: string;
  type: AgentType;
  host: string;
  port?: number;
  status: AgentStatus;
  version?: string;
  labels: Record<string, string>;
  config: Record<string, unknown>;
  lastHeartbeat?: Date;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class Agent extends AggregateRoot<AgentId> {
  private name: string;
  private type: AgentType;
  private host: string;
  private port?: number;
  private status: AgentStatus;
  private version?: string;
  private labels: Record<string, string>;
  private config: Record<string, unknown>;
  private lastHeartbeat?: Date;
  private organizationId: string;
  private workspaceId?: string;
  private tenantId?: string;
  private createdAt: Date;
  private updatedAt: Date;
  private deletedAt?: Date;

  private constructor(props: AgentProps) {
    super();
    this._id = props.id;
    this.name = props.name;
    this.type = props.type;
    this.host = props.host;
    this.port = props.port;
    this.status = props.status;
    this.version = props.version;
    this.labels = props.labels;
    this.config = props.config;
    this.lastHeartbeat = props.lastHeartbeat;
    this.organizationId = props.organizationId;
    this.workspaceId = props.workspaceId;
    this.tenantId = props.tenantId;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.deletedAt = props.deletedAt;
  }

  static create(props: {
    id?: string;
    name: string;
    type: string;
    host: string;
    port?: number;
    version?: string;
    labels?: Record<string, string>;
    config?: Record<string, unknown>;
    organizationId: string;
    workspaceId?: string;
    tenantId?: string;
  }): Agent {
    const id = props.id ? AgentId.fromString(props.id) : AgentId.generate();
    const now = new Date();

    const agent = new Agent({
      id,
      name: props.name,
      type: AgentType.create(props.type),
      host: props.host,
      port: props.port,
      status: AgentStatus.unknown(),
      version: props.version,
      labels: props.labels || {},
      config: props.config || {},
      lastHeartbeat: undefined,
      organizationId: props.organizationId,
      workspaceId: props.workspaceId,
      tenantId: props.tenantId,
      createdAt: now,
      updatedAt: now,
    });

    agent.addDomainEvent(
      new AgentRegisteredEvent(
        id.getValue(),
        props.name,
        props.type,
        props.host,
        props.organizationId,
        props.workspaceId,
        props.tenantId,
      ),
    );

    return agent;
  }

  static reconstitute(props: {
    id: string;
    name: string;
    type: string;
    host: string;
    port?: number;
    status: string;
    version?: string;
    labels: Record<string, string>;
    config: Record<string, unknown>;
    lastHeartbeat?: Date;
    organizationId: string;
    workspaceId?: string;
    tenantId?: string;
    createdAt: Date;
    updatedAt: Date;
    deletedAt?: Date;
  }): Agent {
    return new Agent({
      id: AgentId.fromString(props.id),
      name: props.name,
      type: AgentType.create(props.type),
      host: props.host,
      port: props.port,
      status: AgentStatus.create(props.status),
      version: props.version,
      labels: props.labels,
      config: props.config,
      lastHeartbeat: props.lastHeartbeat,
      organizationId: props.organizationId,
      workspaceId: props.workspaceId,
      tenantId: props.tenantId,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
  }

  // Getters
  getId(): AgentId {
    return this._id;
  }

  getName(): string {
    return this.name;
  }

  getType(): AgentType {
    return this.type;
  }

  getHost(): string {
    return this.host;
  }

  getPort(): number | undefined {
    return this.port;
  }

  getStatus(): AgentStatus {
    return this.status;
  }

  getVersion(): string | undefined {
    return this.version;
  }

  getLabels(): Record<string, string> {
    return { ...this.labels };
  }

  getConfig(): Record<string, unknown> {
    return { ...this.config };
  }

  getLastHeartbeat(): Date | undefined {
    return this.lastHeartbeat;
  }

  getOrganizationId(): string {
    return this.organizationId;
  }

  getWorkspaceId(): string | undefined {
    return this.workspaceId;
  }

  getTenantId(): string | undefined {
    return this.tenantId;
  }

  getCreatedAt(): Date {
    return this.createdAt;
  }

  getUpdatedAt(): Date {
    return this.updatedAt;
  }

  getDeletedAt(): Date | undefined {
    return this.deletedAt;
  }

  isDeleted(): boolean {
    return this.deletedAt !== undefined;
  }

  // Methods
  update(props: {
    name?: string;
    host?: string;
    port?: number;
    version?: string;
    labels?: Record<string, string>;
    config?: Record<string, unknown>;
  }): void {
    if (props.name) this.name = props.name;
    if (props.host) this.host = props.host;
    if (props.port !== undefined) this.port = props.port;
    if (props.version) this.version = props.version;
    if (props.labels) this.labels = props.labels;
    if (props.config) this.config = props.config;
    this.updatedAt = new Date();
  }

  updateStatus(
    newStatus: AgentStatusEnum,
    responseTimeMs?: number,
    errorMessage?: string,
  ): void {
    const previousStatus = this.status.getValue();
    this.status = AgentStatus.fromEnum(newStatus);
    this.updatedAt = new Date();

    if (previousStatus !== newStatus) {
      this.addDomainEvent(
        new AgentHealthUpdatedEvent(
          this._id.getValue(),
          previousStatus,
          newStatus,
          responseTimeMs,
          errorMessage,
        ),
      );
    }
  }

  recordHeartbeat(status?: AgentStatusEnum): void {
    this.lastHeartbeat = new Date();
    if (status) {
      this.updateStatus(status);
    } else if (!this.status.isHealthy()) {
      this.updateStatus(AgentStatusEnum.HEALTHY);
    }
    this.updatedAt = new Date();
  }

  deregister(reason?: string): void {
    this.deletedAt = new Date();
    this.updatedAt = new Date();

    this.addDomainEvent(
      new AgentDeregisteredEvent(this._id.getValue(), this.name, reason),
    );
  }

  isStale(thresholdMinutes: number = 5): boolean {
    if (!this.lastHeartbeat) return true;
    const now = new Date();
    const diffMs = now.getTime() - this.lastHeartbeat.getTime();
    const diffMinutes = diffMs / (1000 * 60);
    return diffMinutes > thresholdMinutes;
  }
}

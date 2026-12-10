import { AggregateRoot } from "@/shared/domain/base/AggregateRoot";
import {
  DatabaseInstanceId,
  DatabaseType,
  Provider,
  InstanceStatus,
  InstanceStatusEnum,
  EnvironmentType,
  ConnectionConfig,
  CollectionConfig,
  defaultCollectionConfig,
} from "../value-objects";
import { InstanceTag } from "../entities/InstanceTag";
import { MonitoringRule } from "../entities/MonitoringRule";

export interface DatabaseInstanceProps {
  id: DatabaseInstanceId;
  name: string;
  displayName?: string;
  type: DatabaseType;
  host: string;
  port: number;
  databaseName?: string;
  version?: string;
  provider: Provider;
  region?: string;
  environment?: EnvironmentType;
  status: InstanceStatus;
  connectionConfig: ConnectionConfig;
  collectionConfig: CollectionConfig;
  metadata: Record<string, unknown>;
  lastSeenAt?: Date;
  lastError?: string;
  errorCount: number;
  maintenanceUntil?: Date;
  agentId?: string;
  tags: InstanceTag[];
  rules: MonitoringRule[];
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class DatabaseInstance extends AggregateRoot<DatabaseInstanceId> {
  private props: DatabaseInstanceProps;

  private constructor(props: DatabaseInstanceProps) {
    super();
    this._id = props.id;
    this.props = props;
  }

  static register(
    params: Omit<
      DatabaseInstanceProps,
      "status" | "errorCount" | "tags" | "rules" | "createdAt" | "updatedAt"
    > & {
      tags?: InstanceTag[];
      rules?: MonitoringRule[];
    },
  ): DatabaseInstance {
    return new DatabaseInstance({
      ...params,
      status: InstanceStatusEnum.UNKNOWN,
      errorCount: 0,
      tags: params.tags ?? [],
      rules: params.rules ?? [],
      collectionConfig: params.collectionConfig ?? defaultCollectionConfig(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  static reconstitute(props: DatabaseInstanceProps): DatabaseInstance {
    return new DatabaseInstance(props);
  }

  // Getters
  get id() {
    return this.props.id;
  }
  get name() {
    return this.props.name;
  }
  get displayName() {
    return this.props.displayName;
  }
  get type() {
    return this.props.type;
  }
  get host() {
    return this.props.host;
  }
  get port() {
    return this.props.port;
  }
  get databaseName() {
    return this.props.databaseName;
  }
  get version() {
    return this.props.version;
  }
  get provider() {
    return this.props.provider;
  }
  get region() {
    return this.props.region;
  }
  get environment() {
    return this.props.environment;
  }
  get status() {
    return this.props.status;
  }
  get connectionConfig() {
    return this.props.connectionConfig;
  }
  get collectionConfig() {
    return this.props.collectionConfig;
  }
  get metadata() {
    return this.props.metadata;
  }
  get lastSeenAt() {
    return this.props.lastSeenAt;
  }
  get lastError() {
    return this.props.lastError;
  }
  get errorCount() {
    return this.props.errorCount;
  }
  get maintenanceUntil() {
    return this.props.maintenanceUntil;
  }
  get agentId() {
    return this.props.agentId;
  }
  get tags() {
    return this.props.tags;
  }
  get rules() {
    return this.props.rules;
  }
  get organizationId() {
    return this.props.organizationId;
  }
  get workspaceId() {
    return this.props.workspaceId;
  }
  get tenantId() {
    return this.props.tenantId;
  }
  get createdAt() {
    return this.props.createdAt;
  }
  get updatedAt() {
    return this.props.updatedAt;
  }
  get deletedAt() {
    return this.props.deletedAt;
  }

  getProps() {
    return { ...this.props };
  }

  // Methods
  update(partial: Partial<Omit<DatabaseInstanceProps, "id">>): void {
    Object.assign(this.props, partial);
    this.props.updatedAt = new Date();
  }

  markOnline(version?: string, metadata?: Record<string, unknown>): void {
    this.props.status = InstanceStatusEnum.ONLINE;
    this.props.lastSeenAt = new Date();
    this.props.errorCount = 0;
    this.props.lastError = undefined;
    if (version) this.props.version = version;
    if (metadata) this.props.metadata = { ...this.props.metadata, ...metadata };
    this.props.updatedAt = new Date();
  }

  markOffline(): void {
    this.props.status = InstanceStatusEnum.OFFLINE;
    this.props.updatedAt = new Date();
  }

  markDegraded(error: string): void {
    this.props.status = InstanceStatusEnum.DEGRADED;
    this.props.lastError = error;
    this.props.updatedAt = new Date();
  }

  startMaintenance(until?: Date): void {
    this.props.status = InstanceStatusEnum.MAINTENANCE;
    this.props.maintenanceUntil = until;
    this.props.updatedAt = new Date();
  }

  endMaintenance(): void {
    this.props.status = InstanceStatusEnum.UNKNOWN;
    this.props.maintenanceUntil = undefined;
    this.props.updatedAt = new Date();
  }

  resetErrors(): void {
    this.props.errorCount = 0;
    this.props.lastError = undefined;
    this.props.updatedAt = new Date();
  }

  incrementError(message: string): void {
    this.props.errorCount += 1;
    this.props.lastError = message;
    this.props.updatedAt = new Date();
  }

  addTag(key: string, value: string): void {
    const existing = this.props.tags.findIndex((t) => t.key === key);
    if (existing >= 0) {
      this.props.tags[existing] = InstanceTag.create({
        id: this.props.tags[existing].id,
        instanceId: this.props.id.value,
        key,
        value,
      });
    } else {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { v4: uuidv4 } = require("uuid");
      this.props.tags.push(
        InstanceTag.create({
          id: uuidv4(),
          instanceId: this.props.id.value,
          key,
          value,
        }),
      );
    }
  }

  removeTag(key: string): void {
    this.props.tags = this.props.tags.filter((t) => t.key !== key);
  }

  replaceTags(tags: Array<{ key: string; value: string }>): void {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { v4: uuidv4 } = require("uuid");
    this.props.tags = tags.map((t) =>
      InstanceTag.create({
        id: uuidv4(),
        instanceId: this.props.id.value,
        key: t.key,
        value: t.value,
      }),
    );
  }

  isAzure(): boolean {
    return ["azure-sql", "azure-managed-instance", "azure-cosmosdb"].includes(
      this.props.provider,
    );
  }

  isAWS(): boolean {
    return ["aws-rds", "aws-aurora", "aws-dynamodb"].includes(
      this.props.provider,
    );
  }

  isAtlas(): boolean {
    return this.props.provider === "mongodb-atlas";
  }
}

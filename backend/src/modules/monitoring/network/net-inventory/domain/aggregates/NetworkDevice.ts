import { AggregateRoot } from '@/shared/domain/base/AggregateRoot';
import {
  NetworkDeviceId,
  DeviceType,
  NetworkProtocol,
  InstanceStatus,
  InstanceStatusEnum,
  Provider,
  EnvironmentType,
  ConnectionConfig,
  CollectionConfig,
  defaultCollectionConfig,
} from '../value-objects';
import { DeviceTag } from '../entities/DeviceTag';
import { MonitoringRule } from '../entities/MonitoringRule';

export interface NetworkDeviceProps {
  id: NetworkDeviceId;
  name: string;
  displayName?: string;
  type: DeviceType;
  vendor: string;
  model?: string;
  firmwareVersion?: string;
  serialNumber?: string;
  ipAddress: string;
  managementIp?: string;
  hostname?: string;
  connectionProtocol: NetworkProtocol;
  port?: number;
  location?: string;
  site?: string;
  rack?: string;
  environment?: EnvironmentType;
  provider?: Provider;
  region?: string;
  status: InstanceStatus;
  connectionConfig: ConnectionConfig;
  collectionConfig: CollectionConfig;
  metadata: Record<string, unknown>;
  lastSeenAt?: Date;
  lastError?: string;
  errorCount: number;
  maintenanceUntil?: Date;
  agentId?: string;
  tags: DeviceTag[];
  rules: MonitoringRule[];
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

type RegisterParams = Omit<NetworkDeviceProps, 'status' | 'errorCount' | 'tags' | 'rules' | 'createdAt' | 'updatedAt'> & {
  tags?: DeviceTag[];
  rules?: MonitoringRule[];
};

export class NetworkDevice extends AggregateRoot<NetworkDeviceId> {
  private props: NetworkDeviceProps;

  private constructor(props: NetworkDeviceProps) {
    super();
    this._id = props.id;
    this.props = props;
  }

  static register(params: RegisterParams): NetworkDevice {
    return new NetworkDevice({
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

  static reconstitute(props: NetworkDeviceProps): NetworkDevice {
    return new NetworkDevice(props);
  }

  // Getters
  get id(): NetworkDeviceId { return this.props.id; }
  get name(): string { return this.props.name; }
  get displayName(): string | undefined { return this.props.displayName; }
  get type(): DeviceType { return this.props.type; }
  get vendor(): string { return this.props.vendor; }
  get model(): string | undefined { return this.props.model; }
  get firmwareVersion(): string | undefined { return this.props.firmwareVersion; }
  get serialNumber(): string | undefined { return this.props.serialNumber; }
  get ipAddress(): string { return this.props.ipAddress; }
  get managementIp(): string | undefined { return this.props.managementIp; }
  get hostname(): string | undefined { return this.props.hostname; }
  get connectionProtocol(): NetworkProtocol { return this.props.connectionProtocol; }
  get port(): number | undefined { return this.props.port; }
  get location(): string | undefined { return this.props.location; }
  get site(): string | undefined { return this.props.site; }
  get rack(): string | undefined { return this.props.rack; }
  get environment(): EnvironmentType | undefined { return this.props.environment; }
  get provider(): Provider | undefined { return this.props.provider; }
  get region(): string | undefined { return this.props.region; }
  get status(): InstanceStatus { return this.props.status; }
  get connectionConfig(): ConnectionConfig { return this.props.connectionConfig; }
  get collectionConfig(): CollectionConfig { return this.props.collectionConfig; }
  get metadata(): Record<string, unknown> { return this.props.metadata; }
  get lastSeenAt(): Date | undefined { return this.props.lastSeenAt; }
  get lastError(): string | undefined { return this.props.lastError; }
  get errorCount(): number { return this.props.errorCount; }
  get maintenanceUntil(): Date | undefined { return this.props.maintenanceUntil; }
  get agentId(): string | undefined { return this.props.agentId; }
  get tags(): DeviceTag[] { return this.props.tags; }
  get rules(): MonitoringRule[] { return this.props.rules; }
  get organizationId(): string { return this.props.organizationId; }
  get workspaceId(): string | undefined { return this.props.workspaceId; }
  get tenantId(): string | undefined { return this.props.tenantId; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }
  get deletedAt(): Date | undefined { return this.props.deletedAt; }

  getProps(): NetworkDeviceProps {
    return { ...this.props };
  }

  update(partial: Partial<Omit<NetworkDeviceProps, 'id'>>): void {
    Object.assign(this.props, partial);
    this.props.updatedAt = new Date();
  }

  markOnline(metadata?: Record<string, unknown>): void {
    this.props.status = InstanceStatusEnum.ONLINE;
    this.props.lastSeenAt = new Date();
    this.props.errorCount = 0;
    this.props.lastError = undefined;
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

  incrementError(message: string): void {
    this.props.errorCount += 1;
    this.props.lastError = message;
    this.props.updatedAt = new Date();
  }

  resetErrors(): void {
    this.props.errorCount = 0;
    this.props.lastError = undefined;
    this.props.updatedAt = new Date();
  }

  replaceTags(tags: Array<{ key: string; value: string }>): void {
    this.props.tags = tags.map((t) =>
      DeviceTag.new(this.props.id.value, t.key, t.value),
    );
  }
}

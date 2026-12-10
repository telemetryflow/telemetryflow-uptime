import { v4 as uuidv4 } from "uuid";
import { InstanceRegisteredEvent } from "../events/instance-registered.event";
import { InstanceStatusChangedEvent } from "../events/instance-status-changed.event";

export interface RegisterRdsMysqlInstanceProps {
  organizationId: string;
  workspaceId?: string;
  credentialId: string;
  dbInstanceIdentifier: string;
  displayName?: string;
  engine: string;
  engineVersion?: string;
  dbInstanceClass?: string;
  storageType?: string;
  allocatedStorage?: number;
  multiAz?: boolean;
  availabilityZone?: string;
  endpointAddress?: string;
  endpointPort?: number;
  vpcId?: string;
  dbStatus?: string;
  performanceInsightsEnabled?: boolean;
  enhancedMonitoringEnabled?: boolean;
  isReadReplica?: boolean;
  sourceDbIdentifier?: string;
  readReplicaIdentifiers?: string[];
  backupRetentionPeriod?: number;
  preferredBackupWindow?: string;
  preferredMaintenanceWindow?: string;
}

export class RdsMysqlInstanceAggregate {
  id: string;
  organizationId: string;
  workspaceId?: string;
  credentialId: string;
  dbInstanceIdentifier: string;
  displayName?: string;
  engine: string;
  engineVersion?: string;
  dbInstanceClass?: string;
  storageType?: string;
  allocatedStorage?: number;
  maxAllocatedStorage?: number;
  storageEncrypted: boolean;
  multiAz: boolean;
  availabilityZone?: string;
  endpointAddress?: string;
  endpointPort?: number;
  vpcId?: string;
  subnetGroup?: string;
  parameterGroup?: string;
  dbStatus: string;
  performanceInsightsEnabled: boolean;
  enhancedMonitoringEnabled: boolean;
  enhancedMonitoringInterval?: number;
  isReadReplica: boolean;
  sourceDbIdentifier?: string;
  readReplicaIdentifiers: string[];
  backupRetentionPeriod?: number;
  preferredBackupWindow?: string;
  preferredMaintenanceWindow?: string;
  pendingModifiedValues?: any;
  agentConnectionId?: string;
  collectionEnabled: boolean;
  lastMetadataRefreshAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;

  private domainEvents: any[] = [];

  static register(props: RegisterRdsMysqlInstanceProps): RdsMysqlInstanceAggregate {
    const instance = new RdsMysqlInstanceAggregate();
    instance.id = uuidv4();
    instance.organizationId = props.organizationId;
    instance.workspaceId = props.workspaceId;
    instance.credentialId = props.credentialId;
    instance.dbInstanceIdentifier = props.dbInstanceIdentifier;
    instance.displayName = props.displayName;
    instance.engine = props.engine;
    instance.engineVersion = props.engineVersion;
    instance.dbInstanceClass = props.dbInstanceClass;
    instance.storageType = props.storageType;
    instance.allocatedStorage = props.allocatedStorage;
    instance.multiAz = props.multiAz ?? false;
    instance.availabilityZone = props.availabilityZone;
    instance.endpointAddress = props.endpointAddress;
    instance.endpointPort = props.endpointPort;
    instance.vpcId = props.vpcId;
    instance.dbStatus = props.dbStatus ?? "available";
    instance.performanceInsightsEnabled = props.performanceInsightsEnabled ?? false;
    instance.enhancedMonitoringEnabled = props.enhancedMonitoringEnabled ?? false;
    instance.isReadReplica = props.isReadReplica ?? false;
    instance.sourceDbIdentifier = props.sourceDbIdentifier;
    instance.readReplicaIdentifiers = props.readReplicaIdentifiers ?? [];
    instance.backupRetentionPeriod = props.backupRetentionPeriod;
    instance.preferredBackupWindow = props.preferredBackupWindow;
    instance.preferredMaintenanceWindow = props.preferredMaintenanceWindow;
    instance.storageEncrypted = false;
    instance.collectionEnabled = true;
    instance.createdAt = new Date();
    instance.updatedAt = new Date();

    instance.domainEvents.push(new InstanceRegisteredEvent(instance.id, instance.dbInstanceIdentifier, instance.organizationId));
    return instance;
  }

  updateStatus(newStatus: string): void {
    if (this.dbStatus !== newStatus) {
      const previousStatus = this.dbStatus;
      this.dbStatus = newStatus;
      this.updatedAt = new Date();
      this.domainEvents.push(new InstanceStatusChangedEvent(this.id, this.dbInstanceIdentifier, previousStatus, newStatus, this.organizationId));
    }
  }

  updateMetadata(metadata: Partial<RdsMysqlInstanceAggregate>): void {
    if (metadata.engineVersion !== undefined) this.engineVersion = metadata.engineVersion;
    if (metadata.dbInstanceClass !== undefined) this.dbInstanceClass = metadata.dbInstanceClass;
    if (metadata.dbStatus !== undefined) this.updateStatus(metadata.dbStatus);
    if (metadata.multiAz !== undefined) this.multiAz = metadata.multiAz;
    if (metadata.endpointAddress !== undefined) this.endpointAddress = metadata.endpointAddress;
    if (metadata.endpointPort !== undefined) this.endpointPort = metadata.endpointPort;
    if (metadata.readReplicaIdentifiers !== undefined) this.readReplicaIdentifiers = metadata.readReplicaIdentifiers;
    if (metadata.pendingModifiedValues !== undefined) this.pendingModifiedValues = metadata.pendingModifiedValues;
    if (metadata.allocatedStorage !== undefined) this.allocatedStorage = metadata.allocatedStorage;
    this.lastMetadataRefreshAt = new Date();
    this.updatedAt = new Date();
  }

  deregister(): void {
    this.dbStatus = "deleted";
    this.collectionEnabled = false;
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

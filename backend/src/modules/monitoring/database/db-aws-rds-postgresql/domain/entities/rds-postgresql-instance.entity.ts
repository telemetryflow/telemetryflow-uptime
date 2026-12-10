import { v4 as uuidv4 } from "uuid";

export type InstanceStatus =
  | "available"
  | "creating"
  | "deleting"
  | "failed"
  | "backing-up"
  | "maintenance"
  | "modifying"
  | "upgrading"
  | "rebooting"
  | "restoring"
  | "incompatible-parameters"
  | "incompatible-restore"
  | "storage-optimization"
  | "stopped"
  | "stopping"
  | "starting"
  | "unknown";

export interface RdsPostgresqlInstanceProps {
  organizationId: string;
  workspaceId?: string;
  credentialId: string;
  dbInstanceIdentifier: string;
  dbInstanceArn: string;
  engine: string;
  engineVersion?: string;
  dbInstanceClass?: string;
  dbInstanceStatus?: InstanceStatus;
  allocatedStorage?: number;
  storageType?: string;
  storageEncrypted?: boolean;
  multiAz?: boolean;
  availabilityZone?: string;
  endpointAddress?: string;
  endpointPort?: number;
  dbParameterGroup?: string;
  backupRetentionPeriod?: number;
  preferredBackupWindow?: string;
  preferredMaintenanceWindow?: string;
  autoMinorVersionUpgrade?: boolean;
  deletionProtection?: boolean;
  maxAllocatedStorage?: number;
  storageThroughput?: number;
  readReplicaSourceIdentifier?: string;
  readReplicaIdentifiers?: string[];
  performanceInsightsEnabled?: boolean;
  performanceInsightsRetentionDays?: number;
  enhancedMonitoringEnabled?: boolean;
  enabledCloudwatchLogsExports?: string[];
  instanceCreateTime?: Date;
  pendingModifiedValues?: Record<string, unknown> | null;
  vpcSecurityGroups?: Array<{ vpcSecurityGroupId: string; status: string }>;
  awsTags?: Array<{ key: string; value: string }>;
  displayName?: string;
  tags?: Record<string, string>;
}

export class RdsPostgresqlInstance {
  readonly id: string;
  readonly organizationId: string;
  readonly workspaceId?: string;
  readonly credentialId: string;
  dbInstanceIdentifier: string;
  dbInstanceArn: string;
  engine: string;
  engineVersion?: string;
  dbInstanceClass?: string;
  dbInstanceStatus: InstanceStatus;
  allocatedStorage?: number;
  storageType?: string;
  storageEncrypted: boolean;
  multiAz: boolean;
  availabilityZone?: string;
  endpointAddress?: string;
  endpointPort?: number;
  dbParameterGroup?: string;
  backupRetentionPeriod: number;
  preferredBackupWindow?: string;
  preferredMaintenanceWindow?: string;
  autoMinorVersionUpgrade: boolean;
  deletionProtection: boolean;
  maxAllocatedStorage?: number;
  storageThroughput?: number;
  readReplicaSourceIdentifier?: string;
  readReplicaIdentifiers: string[];
  performanceInsightsEnabled: boolean;
  performanceInsightsRetentionDays?: number;
  enhancedMonitoringEnabled: boolean;
  enabledCloudwatchLogsExports: string[];
  instanceCreateTime?: Date;
  pendingModifiedValues: Record<string, unknown> | null;
  vpcSecurityGroups: Array<{ vpcSecurityGroupId: string; status: string }>;
  awsTags: Array<{ key: string; value: string }>;
  displayName?: string;
  tags: Record<string, string>;
  lastSyncAt?: Date;
  lastSyncError?: string;
  readonly createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;

  private domainEvents: unknown[] = [];

  private constructor() {}

  static register(props: RdsPostgresqlInstanceProps): RdsPostgresqlInstance {
    const instance = Object.create(RdsPostgresqlInstance.prototype);
    Object.assign(instance, {
      id: uuidv4(),
      organizationId: props.organizationId,
      workspaceId: props.workspaceId,
      credentialId: props.credentialId,
      dbInstanceIdentifier: props.dbInstanceIdentifier,
      dbInstanceArn: props.dbInstanceArn,
      engine: props.engine,
      engineVersion: props.engineVersion,
      dbInstanceClass: props.dbInstanceClass,
      dbInstanceStatus: props.dbInstanceStatus ?? "available",
      allocatedStorage: props.allocatedStorage,
      storageType: props.storageType,
      storageEncrypted: props.storageEncrypted ?? false,
      multiAz: props.multiAz ?? false,
      availabilityZone: props.availabilityZone,
      endpointAddress: props.endpointAddress,
      endpointPort: props.endpointPort,
      dbParameterGroup: props.dbParameterGroup,
      backupRetentionPeriod: props.backupRetentionPeriod ?? 0,
      preferredBackupWindow: props.preferredBackupWindow,
      preferredMaintenanceWindow: props.preferredMaintenanceWindow,
      autoMinorVersionUpgrade: props.autoMinorVersionUpgrade ?? true,
      deletionProtection: props.deletionProtection ?? true,
      maxAllocatedStorage: props.maxAllocatedStorage,
      storageThroughput: props.storageThroughput,
      readReplicaSourceIdentifier: props.readReplicaSourceIdentifier,
      readReplicaIdentifiers: props.readReplicaIdentifiers ?? [],
      performanceInsightsEnabled: props.performanceInsightsEnabled ?? false,
      performanceInsightsRetentionDays: props.performanceInsightsRetentionDays,
      enhancedMonitoringEnabled: props.enhancedMonitoringEnabled ?? false,
      enabledCloudwatchLogsExports: props.enabledCloudwatchLogsExports ?? [],
      instanceCreateTime: props.instanceCreateTime,
      pendingModifiedValues: props.pendingModifiedValues ?? null,
      vpcSecurityGroups: props.vpcSecurityGroups ?? [],
      awsTags: props.awsTags ?? [],
      displayName: props.displayName,
      tags: props.tags ?? {},
      createdAt: new Date(),
      updatedAt: new Date(),
      domainEvents: [{
        eventName: "InstanceRegistered",
        instanceId: uuidv4(),
        organizationId: props.organizationId,
        dbInstanceIdentifier: props.dbInstanceIdentifier,
        engine: props.engine,
      }],
    });
    instance.domainEvents[0].instanceId = instance.id;
    return instance;
  }

  static reconstitute(props: {
    id: string;
    organizationId: string;
    workspaceId?: string;
    credentialId: string;
    dbInstanceIdentifier: string;
    dbInstanceArn: string;
    engine: string;
    engineVersion?: string;
    dbInstanceClass?: string;
    dbInstanceStatus: InstanceStatus;
    allocatedStorage?: number;
    storageType?: string;
    storageEncrypted: boolean;
    multiAz: boolean;
    availabilityZone?: string;
    endpointAddress?: string;
    endpointPort?: number;
    dbParameterGroup?: string;
    backupRetentionPeriod: number;
    preferredBackupWindow?: string;
    preferredMaintenanceWindow?: string;
    autoMinorVersionUpgrade: boolean;
    deletionProtection: boolean;
    maxAllocatedStorage?: number;
    storageThroughput?: number;
    readReplicaSourceIdentifier?: string;
    readReplicaIdentifiers: string[];
    performanceInsightsEnabled: boolean;
    performanceInsightsRetentionDays?: number;
    enhancedMonitoringEnabled: boolean;
    enabledCloudwatchLogsExports: string[];
    instanceCreateTime?: Date;
    pendingModifiedValues: Record<string, unknown> | null;
    vpcSecurityGroups: Array<{ vpcSecurityGroupId: string; status: string }>;
    awsTags: Array<{ key: string; value: string }>;
    displayName?: string;
    tags: Record<string, string>;
    lastSyncAt?: Date;
    lastSyncError?: string;
    createdAt: Date;
    updatedAt: Date;
    deletedAt?: Date;
  }): RdsPostgresqlInstance {
    const instance = Object.create(RdsPostgresqlInstance.prototype);
    Object.assign(instance, {
      id: props.id,
      organizationId: props.organizationId,
      workspaceId: props.workspaceId,
      credentialId: props.credentialId,
      dbInstanceIdentifier: props.dbInstanceIdentifier,
      dbInstanceArn: props.dbInstanceArn,
      engine: props.engine,
      engineVersion: props.engineVersion,
      dbInstanceClass: props.dbInstanceClass,
      dbInstanceStatus: props.dbInstanceStatus,
      allocatedStorage: props.allocatedStorage,
      storageType: props.storageType,
      storageEncrypted: props.storageEncrypted,
      multiAz: props.multiAz,
      availabilityZone: props.availabilityZone,
      endpointAddress: props.endpointAddress,
      endpointPort: props.endpointPort,
      dbParameterGroup: props.dbParameterGroup,
      backupRetentionPeriod: props.backupRetentionPeriod,
      preferredBackupWindow: props.preferredBackupWindow,
      preferredMaintenanceWindow: props.preferredMaintenanceWindow,
      autoMinorVersionUpgrade: props.autoMinorVersionUpgrade,
      deletionProtection: props.deletionProtection,
      maxAllocatedStorage: props.maxAllocatedStorage,
      storageThroughput: props.storageThroughput,
      readReplicaSourceIdentifier: props.readReplicaSourceIdentifier,
      readReplicaIdentifiers: props.readReplicaIdentifiers,
      performanceInsightsEnabled: props.performanceInsightsEnabled,
      performanceInsightsRetentionDays: props.performanceInsightsRetentionDays,
      enhancedMonitoringEnabled: props.enhancedMonitoringEnabled,
      enabledCloudwatchLogsExports: props.enabledCloudwatchLogsExports,
      instanceCreateTime: props.instanceCreateTime,
      pendingModifiedValues: props.pendingModifiedValues,
      vpcSecurityGroups: props.vpcSecurityGroups,
      awsTags: props.awsTags,
      displayName: props.displayName,
      tags: props.tags,
      lastSyncAt: props.lastSyncAt,
      lastSyncError: props.lastSyncError,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
      domainEvents: [],
    });
    return instance;
  }

  /**
   * Update instance status with transition validation.
   */
  updateStatus(newStatus: InstanceStatus): void {
    const previousStatus = this.dbInstanceStatus;

    if (!this.isValidTransition(previousStatus, newStatus)) {
      return; // Silently ignore invalid transitions
    }

    this.dbInstanceStatus = newStatus;
    this.updatedAt = new Date();

    if (previousStatus !== newStatus) {
      this.domainEvents.push({
        eventName: "InstanceStatusChanged",
        instanceId: this.id,
        organizationId: this.organizationId,
        dbInstanceIdentifier: this.dbInstanceIdentifier,
        previousStatus,
        newStatus,
        changedAt: new Date(),
      });
    }
  }

  /**
   * Update instance from AWS sync data.
   */
  updateFromAws(data: Partial<RdsPostgresqlInstanceProps>): void {
    if (data.engineVersion !== undefined) this.engineVersion = data.engineVersion;
    if (data.dbInstanceClass !== undefined) this.dbInstanceClass = data.dbInstanceClass;
    if (data.allocatedStorage !== undefined) this.allocatedStorage = data.allocatedStorage;
    if (data.storageType !== undefined) this.storageType = data.storageType;
    if (data.multiAz !== undefined) this.multiAz = data.multiAz;
    if (data.availabilityZone !== undefined) this.availabilityZone = data.availabilityZone;
    if (data.endpointAddress !== undefined) this.endpointAddress = data.endpointAddress;
    if (data.endpointPort !== undefined) this.endpointPort = data.endpointPort;
    if (data.backupRetentionPeriod !== undefined) this.backupRetentionPeriod = data.backupRetentionPeriod;
    if (data.maxAllocatedStorage !== undefined) this.maxAllocatedStorage = data.maxAllocatedStorage;
    if (data.readReplicaIdentifiers !== undefined) this.readReplicaIdentifiers = data.readReplicaIdentifiers;
    if (data.performanceInsightsEnabled !== undefined) this.performanceInsightsEnabled = data.performanceInsightsEnabled;
    if (data.enhancedMonitoringEnabled !== undefined) this.enhancedMonitoringEnabled = data.enhancedMonitoringEnabled;
    if (data.enabledCloudwatchLogsExports !== undefined) this.enabledCloudwatchLogsExports = data.enabledCloudwatchLogsExports;
    if (data.pendingModifiedValues !== undefined) this.pendingModifiedValues = data.pendingModifiedValues;
    if (data.vpcSecurityGroups !== undefined) this.vpcSecurityGroups = data.vpcSecurityGroups;
    if (data.awsTags !== undefined) this.awsTags = data.awsTags;

    if (data.dbInstanceStatus !== undefined) {
      this.updateStatus(data.dbInstanceStatus);
    }

    this.lastSyncAt = new Date();
    this.lastSyncError = undefined;
    this.updatedAt = new Date();

    // Detect storage autoscale
    if (
      data.maxAllocatedStorage !== undefined &&
      data.maxAllocatedStorage > (this.maxAllocatedStorage ?? 0)
    ) {
      this.domainEvents.push({
        eventName: "StorageAutoscaleDetected",
        instanceId: this.id,
        organizationId: this.organizationId,
        dbInstanceIdentifier: this.dbInstanceIdentifier,
        previousMax: this.maxAllocatedStorage,
        newMax: data.maxAllocatedStorage,
        detectedAt: new Date(),
      });
    }
  }

  /**
   * Record a sync error.
   */
  recordSyncError(error: string): void {
    this.lastSyncAt = new Date();
    this.lastSyncError = error;
    this.updatedAt = new Date();
  }

  /**
   * Soft-delete the instance.
   */
  deregister(): void {
    this.dbInstanceStatus = "deleting";
    this.deletedAt = new Date();
    this.updatedAt = new Date();
  }

  isDeregistered(): boolean {
    return this.deletedAt !== undefined;
  }

  /**
   * Check if this is a read replica.
   */
  get isReadReplica(): boolean {
    return !!this.readReplicaSourceIdentifier;
  }

  /**
   * Check if this instance has read replicas.
   */
  get hasReplicas(): boolean {
    return this.readReplicaIdentifiers.length > 0;
  }

  /**
   * Check if the instance is in a healthy state.
   */
  get isHealthy(): boolean {
    return (
      this.dbInstanceStatus === "available" ||
      this.dbInstanceStatus === "backing-up" ||
      this.dbInstanceStatus === "modifying"
    );
  }

  /**
   * Validate status transitions.
   */
  private isValidTransition(
    from: InstanceStatus,
    to: InstanceStatus,
  ): boolean {
    if (from === to) return true;

    const validTransitions: Record<string, InstanceStatus[]> = {
      creating: ["available", "failed"],
      available: [
        "deleting",
        "backing-up",
        "maintenance",
        "modifying",
        "upgrading",
        "rebooting",
        "restoring",
        "storage-optimization",
        "stopped",
        "stopping",
        "unknown",
      ],
      "backing-up": ["available", "maintenance", "modifying"],
      maintenance: ["available", "modifying", "unknown"],
      modifying: ["available", "upgrading", "unknown"],
      upgrading: ["available", "unknown"],
      rebooting: ["available", "unknown"],
      restoring: ["available", "unknown"],
      "storage-optimization": ["available", "unknown"],
      stopped: ["available", "starting", "deleting"],
      stopping: ["stopped", "unknown"],
      failed: ["deleting", "unknown"],
      unknown: [
        "available",
        "creating",
        "deleting",
        "failed",
        "stopped",
        "modifying",
      ],
    };

    return (validTransitions[from] ?? []).includes(to);
  }

  getDomainEvents(): unknown[] {
    return [...this.domainEvents];
  }

  clearDomainEvents(): void {
    this.domainEvents = [];
  }
}

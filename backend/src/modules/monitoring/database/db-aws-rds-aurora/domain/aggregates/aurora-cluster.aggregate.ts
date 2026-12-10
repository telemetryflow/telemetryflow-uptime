import { v4 as uuidv4 } from "uuid";

import { AuroraFailoverDetectedEvent } from "../events/aurora-failover-detected.event";
import { AuroraInstanceAddedEvent } from "../events/aurora-instance-added.event";
import { AuroraInstanceRemovedEvent } from "../events/aurora-instance-removed.event";

export interface RegisterAuroraClusterProps {
  organizationId: string;
  workspaceId?: string;
  dbConnectionId: string;
  clusterArn: string;
  clusterIdentifier: string;
  engineType: string;
  engineVersion?: string;
  clusterStatus?: string;
  writerInstanceId?: string;
  readerInstanceIds?: string[];
  clusterEndpoint?: string;
  readerEndpoint?: string;
  customEndpoints?: Array<{
    endpoint: string;
    targetInstances: string[];
  }>;
  availabilityZones?: string[];
  isServerlessV2?: boolean;
  minAcu?: number;
  maxAcu?: number;
  isGlobalDatabase?: boolean;
  globalClusterArn?: string;
  backtrackWindow?: number;
  parallelQueryEnabled?: boolean;
  deletionProtection?: boolean;
}

export interface UpdateTopologyProps {
  clusterStatus?: string;
  writerInstanceId?: string;
  readerInstanceIds?: string[];
  clusterEndpoint?: string;
  readerEndpoint?: string;
  customEndpoints?: Array<{
    endpoint: string;
    targetInstances: string[];
  }>;
  availabilityZones?: string[];
  engineVersion?: string;
}

export interface UpdateGlobalStatusProps {
  isGlobalDatabase: boolean;
  globalClusterArn?: string;
}

export class AuroraCluster {
  id: string;
  organizationId: string;
  workspaceId?: string;
  dbConnectionId: string;
  clusterArn: string;
  clusterIdentifier: string;
  engineType: string;
  engineVersion?: string;
  clusterStatus: string;
  writerInstanceId?: string;
  readerInstanceIds: string[];
  clusterEndpoint?: string;
  readerEndpoint?: string;
  customEndpoints: Array<{ endpoint: string; targetInstances: string[] }>;
  availabilityZones: string[];
  isServerlessV2: boolean;
  minAcu?: number;
  maxAcu?: number;
  isGlobalDatabase: boolean;
  globalClusterArn?: string;
  backtrackWindow?: number;
  parallelQueryEnabled: boolean;
  deletionProtection: boolean;
  lastTopologySyncAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;

  private domainEvents: any[] = [];

  private constructor() {}

  static register(props: RegisterAuroraClusterProps): AuroraCluster {
    const cluster = new AuroraCluster();
    cluster.id = uuidv4();
    cluster.organizationId = props.organizationId;
    cluster.workspaceId = props.workspaceId;
    cluster.dbConnectionId = props.dbConnectionId;
    cluster.clusterArn = props.clusterArn;
    cluster.clusterIdentifier = props.clusterIdentifier;
    cluster.engineType = props.engineType;
    cluster.engineVersion = props.engineVersion;
    cluster.clusterStatus = props.clusterStatus ?? "available";
    cluster.writerInstanceId = props.writerInstanceId;
    cluster.readerInstanceIds = props.readerInstanceIds ?? [];
    cluster.clusterEndpoint = props.clusterEndpoint;
    cluster.readerEndpoint = props.readerEndpoint;
    cluster.customEndpoints = props.customEndpoints ?? [];
    cluster.availabilityZones = props.availabilityZones ?? [];
    cluster.isServerlessV2 = props.isServerlessV2 ?? false;
    cluster.minAcu = props.minAcu;
    cluster.maxAcu = props.maxAcu;
    cluster.isGlobalDatabase = props.isGlobalDatabase ?? false;
    cluster.globalClusterArn = props.globalClusterArn;
    cluster.backtrackWindow = props.backtrackWindow;
    cluster.parallelQueryEnabled = props.parallelQueryEnabled ?? false;
    cluster.deletionProtection = props.deletionProtection ?? true;
    cluster.createdAt = new Date();
    cluster.updatedAt = new Date();
    return cluster;
  }

  updateTopology(props: UpdateTopologyProps): void {
    const previousReaderIds = [...this.readerInstanceIds];
    const previousWriterId = this.writerInstanceId;

    if (props.clusterStatus !== undefined) this.clusterStatus = props.clusterStatus;
    if (props.writerInstanceId !== undefined) this.writerInstanceId = props.writerInstanceId;
    if (props.readerInstanceIds !== undefined) this.readerInstanceIds = props.readerInstanceIds;
    if (props.clusterEndpoint !== undefined) this.clusterEndpoint = props.clusterEndpoint;
    if (props.readerEndpoint !== undefined) this.readerEndpoint = props.readerEndpoint;
    if (props.customEndpoints !== undefined) this.customEndpoints = props.customEndpoints;
    if (props.availabilityZones !== undefined) this.availabilityZones = props.availabilityZones;
    if (props.engineVersion !== undefined) this.engineVersion = props.engineVersion;

    this.lastTopologySyncAt = new Date();
    this.updatedAt = new Date();

    // Detect added instances
    const addedIds = this.readerInstanceIds.filter(
      (id) => !previousReaderIds.includes(id),
    );
    for (const instanceId of addedIds) {
      this.domainEvents.push(
        new AuroraInstanceAddedEvent(
          this.id,
          this.clusterIdentifier,
          instanceId,
          "reader",
          this.organizationId,
        ),
      );
    }

    // Detect removed instances
    const removedIds = previousReaderIds.filter(
      (id) => !this.readerInstanceIds.includes(id),
    );
    for (const instanceId of removedIds) {
      this.domainEvents.push(
        new AuroraInstanceRemovedEvent(
          this.id,
          this.clusterIdentifier,
          instanceId,
          this.organizationId,
        ),
      );
    }

    // Detect writer addition via topology update
    if (
      props.writerInstanceId !== undefined &&
      previousWriterId === undefined &&
      props.writerInstanceId !== undefined
    ) {
      this.domainEvents.push(
        new AuroraInstanceAddedEvent(
          this.id,
          this.clusterIdentifier,
          props.writerInstanceId,
          "writer",
          this.organizationId,
        ),
      );
    }
  }

  deregister(): void {
    this.clusterStatus = "deleted";
    this.deletedAt = new Date();
    this.updatedAt = new Date();
  }

  detectFailover(
    newWriterId: string,
  ): { previousWriter: string; newWriter: string } | null {
    if (
      this.writerInstanceId === undefined ||
      this.writerInstanceId === newWriterId
    ) {
      return null;
    }

    const previousWriter = this.writerInstanceId;

    // Move old writer to reader list
    if (!this.readerInstanceIds.includes(previousWriter)) {
      this.readerInstanceIds.push(previousWriter);
    }

    // Remove new writer from reader list if present
    this.readerInstanceIds = this.readerInstanceIds.filter(
      (id) => id !== newWriterId,
    );

    this.writerInstanceId = newWriterId;
    this.updatedAt = new Date();

    const failoverEvent = new AuroraFailoverDetectedEvent(
      this.id,
      this.clusterIdentifier,
      previousWriter,
      newWriterId,
      this.organizationId,
    );

    this.domainEvents.push(failoverEvent);

    return { previousWriter, newWriter: newWriterId };
  }

  updateGlobalStatus(props: UpdateGlobalStatusProps): void {
    this.isGlobalDatabase = props.isGlobalDatabase;
    this.globalClusterArn = props.globalClusterArn;
    this.updatedAt = new Date();
  }

  getDomainEvents(): any[] {
    return [...this.domainEvents];
  }

  clearDomainEvents(): void {
    this.domainEvents = [];
  }
}

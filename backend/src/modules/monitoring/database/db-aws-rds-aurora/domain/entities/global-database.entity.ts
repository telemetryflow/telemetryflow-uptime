export interface SecondaryClusterInfo {
  clusterId: string;
  region: string;
  status: string;
}

export class GlobalDatabase {
  id: string;
  organizationId: string;
  globalClusterArn: string;
  globalClusterIdentifier: string;
  primaryClusterId?: string;
  primaryRegion?: string;
  secondaryClusters: SecondaryClusterInfo[];
  secondaryRegions: string[];
  replicationStatus?: string;
  storageEncrypted: boolean;
  lastSyncAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;

  private constructor() {}

  static create(props: {
    id: string;
    organizationId: string;
    globalClusterArn: string;
    globalClusterIdentifier: string;
    primaryClusterId?: string;
    primaryRegion?: string;
    secondaryClusters?: SecondaryClusterInfo[];
    secondaryRegions?: string[];
    replicationStatus?: string;
    storageEncrypted?: boolean;
  }): GlobalDatabase {
    const db = new GlobalDatabase();
    db.id = props.id;
    db.organizationId = props.organizationId;
    db.globalClusterArn = props.globalClusterArn;
    db.globalClusterIdentifier = props.globalClusterIdentifier;
    db.primaryClusterId = props.primaryClusterId;
    db.primaryRegion = props.primaryRegion;
    db.secondaryClusters = props.secondaryClusters ?? [];
    db.secondaryRegions = props.secondaryRegions ?? [];
    db.replicationStatus = props.replicationStatus;
    db.storageEncrypted = props.storageEncrypted ?? true;
    db.createdAt = new Date();
    db.updatedAt = new Date();
    return db;
  }

  updateReplicationStatus(status: string): void {
    this.replicationStatus = status;
    this.lastSyncAt = new Date();
    this.updatedAt = new Date();
  }

  recordFailover(
    newPrimaryRegion: string,
  ): { previousPrimary: string; newPrimary: string } | null {
    if (
      this.primaryRegion === undefined ||
      this.primaryRegion === newPrimaryRegion
    ) {
      return null;
    }

    const previousPrimary = this.primaryRegion;

    // Move old primary to secondary list
    if (this.primaryClusterId) {
      this.secondaryClusters.push({
        clusterId: this.primaryClusterId,
        region: previousPrimary,
        status: "replicating",
      });
      if (!this.secondaryRegions.includes(previousPrimary)) {
        this.secondaryRegions.push(previousPrimary);
      }
    }

    // Remove new primary from secondary list
    const targetSecondary = this.secondaryClusters.find(
      (s) => s.region === newPrimaryRegion,
    );
    this.secondaryClusters = this.secondaryClusters.filter(
      (s) => s.region !== newPrimaryRegion,
    );
    this.secondaryRegions = this.secondaryRegions.filter(
      (r) => r !== newPrimaryRegion,
    );

    // Promote new primary
    if (targetSecondary) {
      this.primaryClusterId = targetSecondary.clusterId;
    }
    this.primaryRegion = newPrimaryRegion;
    this.replicationStatus = "failover-in-progress";
    this.updatedAt = new Date();

    return { previousPrimary, newPrimary: newPrimaryRegion };
  }

  addSecondaryCluster(info: SecondaryClusterInfo): void {
    const exists = this.secondaryClusters.some(
      (s) => s.clusterId === info.clusterId || s.region === info.region,
    );
    if (!exists) {
      this.secondaryClusters.push(info);
      if (!this.secondaryRegions.includes(info.region)) {
        this.secondaryRegions.push(info.region);
      }
      this.updatedAt = new Date();
    }
  }

  removeSecondaryCluster(clusterId: string): void {
    const removed = this.secondaryClusters.find(
      (s) => s.clusterId === clusterId,
    );
    this.secondaryClusters = this.secondaryClusters.filter(
      (s) => s.clusterId !== clusterId,
    );
    if (removed) {
      const stillHasRegion = this.secondaryClusters.some(
        (s) => s.region === removed.region,
      );
      if (!stillHasRegion) {
        this.secondaryRegions = this.secondaryRegions.filter(
          (r) => r !== removed.region,
        );
      }
    }
    this.updatedAt = new Date();
  }
}

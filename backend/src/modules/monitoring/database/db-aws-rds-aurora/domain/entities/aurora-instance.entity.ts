export class AuroraInstance {
  id: string;
  organizationId: string;
  clusterTopologyId: string;
  instanceIdentifier: string;
  instanceArn?: string;
  instanceClass?: string;
  role: "writer" | "reader";
  availabilityZone?: string;
  status: string;
  isServerlessV2: boolean;
  currentAcu?: number;
  promotionTier: number;
  performanceInsightsArn?: string;
  engineVersion?: string;
  autoMinorVersionUpgrade: boolean;
  lastStatusSyncAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;

  private constructor() {}

  static create(props: {
    id: string;
    organizationId: string;
    clusterTopologyId: string;
    instanceIdentifier: string;
    instanceArn?: string;
    instanceClass?: string;
    role: "writer" | "reader";
    availabilityZone?: string;
    status?: string;
    isServerlessV2?: boolean;
    currentAcu?: number;
    promotionTier?: number;
    performanceInsightsArn?: string;
    engineVersion?: string;
    autoMinorVersionUpgrade?: boolean;
  }): AuroraInstance {
    const instance = new AuroraInstance();
    instance.id = props.id;
    instance.organizationId = props.organizationId;
    instance.clusterTopologyId = props.clusterTopologyId;
    instance.instanceIdentifier = props.instanceIdentifier;
    instance.instanceArn = props.instanceArn;
    instance.instanceClass = props.instanceClass;
    instance.role = props.role;
    instance.availabilityZone = props.availabilityZone;
    instance.status = props.status ?? "available";
    instance.isServerlessV2 = props.isServerlessV2 ?? false;
    instance.currentAcu = props.currentAcu;
    instance.promotionTier = props.promotionTier ?? 1;
    instance.performanceInsightsArn = props.performanceInsightsArn;
    instance.engineVersion = props.engineVersion;
    instance.autoMinorVersionUpgrade = props.autoMinorVersionUpgrade ?? true;
    instance.createdAt = new Date();
    instance.updatedAt = new Date();
    return instance;
  }

  updateStatus(status: string): void {
    this.status = status;
    this.lastStatusSyncAt = new Date();
    this.updatedAt = new Date();
  }

  updateRole(role: "writer" | "reader"): void {
    this.role = role;
    this.updatedAt = new Date();
  }

  updateACU(acu: number): void {
    this.currentAcu = acu;
    this.updatedAt = new Date();
  }
}

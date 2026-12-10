export class UpdateAuroraClusterCommand {
  constructor(
    public readonly clusterId: string,
    public readonly organizationId: string,
    public readonly engineVersion?: string,
    public readonly collectionIntervalSeconds?: number,
    public readonly performanceInsightsEnabled?: boolean,
    public readonly enhancedMonitoringEnabled?: boolean,
    public readonly minAcu?: number,
    public readonly maxAcu?: number,
    public readonly deletionProtection?: boolean,
  ) {}
}

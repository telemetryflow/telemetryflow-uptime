export class RegisterAuroraClusterCommand {
  constructor(
    public readonly organizationId: string,
    public readonly clusterIdentifier: string,
    public readonly engineType: string,
    public readonly engineVersion?: string,
    public readonly awsRegion?: string,
    public readonly credentialReference?: string,
    public readonly collectionIntervalSeconds?: number,
    public readonly performanceInsightsEnabled?: boolean,
    public readonly isServerlessV2?: boolean,
    public readonly minAcu?: number,
    public readonly maxAcu?: number,
    public readonly isGlobalDatabase?: boolean,
    public readonly workspaceId?: string,
  ) {}
}

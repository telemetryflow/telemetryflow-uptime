export class SyncAuroraTopologyCommand {
  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
    public readonly writer: {
      instanceIdentifier: string;
      instanceArn?: string;
      instanceClass?: string;
      availabilityZone?: string;
      status?: string;
      engineVersion?: string;
      promotionTier?: number;
    } | null,
    public readonly readers: Array<{
      instanceIdentifier: string;
      instanceArn?: string;
      instanceClass?: string;
      availabilityZone?: string;
      status?: string;
      engineVersion?: string;
      promotionTier?: number;
    }>,
    public readonly endpoints: {
      clusterEndpoint?: string;
      readerEndpoint?: string;
      customEndpoints?: Array<{ endpoint: string; targetInstances: string[] }>;
    },
    public readonly availabilityZones: string[],
  ) {}
}

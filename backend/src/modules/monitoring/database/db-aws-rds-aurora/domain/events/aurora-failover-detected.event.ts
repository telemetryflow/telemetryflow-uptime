export class AuroraFailoverDetectedEvent {
  constructor(
    public readonly clusterId: string,
    public readonly clusterIdentifier: string,
    public readonly previousWriter: string,
    public readonly newWriter: string,
    public readonly organizationId: string,
  ) {}
}

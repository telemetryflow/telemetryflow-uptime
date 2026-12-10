export class AuroraGlobalFailoverEvent {
  constructor(
    public readonly globalClusterArn: string,
    public readonly globalClusterIdentifier: string,
    public readonly previousPrimaryRegion: string,
    public readonly newPrimaryRegion: string,
    public readonly organizationId: string,
  ) {}
}

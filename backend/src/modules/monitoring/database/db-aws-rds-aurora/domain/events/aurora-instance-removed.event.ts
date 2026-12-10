export class AuroraInstanceRemovedEvent {
  constructor(
    public readonly clusterId: string,
    public readonly clusterIdentifier: string,
    public readonly instanceIdentifier: string,
    public readonly organizationId: string,
  ) {}
}

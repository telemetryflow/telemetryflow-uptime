export class AuroraInstanceAddedEvent {
  constructor(
    public readonly clusterId: string,
    public readonly clusterIdentifier: string,
    public readonly instanceIdentifier: string,
    public readonly role: "writer" | "reader",
    public readonly organizationId: string,
  ) {}
}

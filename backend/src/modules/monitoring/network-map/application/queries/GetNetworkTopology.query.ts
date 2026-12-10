export class GetNetworkTopologyQuery {
  constructor(
    public readonly organizationId: string,
    public readonly depth?: number,
    public readonly cluster?: string,
    public readonly namespace?: string,
  ) {}
}

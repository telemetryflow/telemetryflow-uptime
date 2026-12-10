export class GetNetworkPathsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly sourceIp?: string,
    public readonly destinationIp?: string,
  ) {}
}

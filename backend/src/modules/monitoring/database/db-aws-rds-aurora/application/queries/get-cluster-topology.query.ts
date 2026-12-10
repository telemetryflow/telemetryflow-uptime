export class GetClusterTopologyQuery {
  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
  ) {}
}

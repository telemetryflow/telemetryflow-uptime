export class GetAuroraClusterQuery {
  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
  ) {}
}

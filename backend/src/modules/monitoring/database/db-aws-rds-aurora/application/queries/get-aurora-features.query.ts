export class GetAuroraFeaturesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
  ) {}
}

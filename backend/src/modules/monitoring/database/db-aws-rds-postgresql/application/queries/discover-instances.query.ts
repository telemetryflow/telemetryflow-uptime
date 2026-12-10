export class DiscoverInstancesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly credentialId: string,
  ) {}
}

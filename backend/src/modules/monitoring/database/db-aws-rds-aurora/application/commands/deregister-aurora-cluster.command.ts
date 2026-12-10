export class DeregisterAuroraClusterCommand {
  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
  ) {}
}

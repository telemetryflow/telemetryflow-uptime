export class DeregisterClusterCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}

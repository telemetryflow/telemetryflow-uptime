export class ListNamespacesQuery {
  constructor(
    public readonly clusterId: string,
    public readonly organizationId: string,
    public readonly status?: string,
    public readonly name?: string,
  ) {}
}

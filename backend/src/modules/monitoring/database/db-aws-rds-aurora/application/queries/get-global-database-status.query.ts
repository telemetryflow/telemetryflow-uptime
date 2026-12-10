export class GetGlobalDatabaseStatusQuery {
  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
  ) {}
}

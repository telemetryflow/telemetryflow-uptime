export class SqliteDatabaseDiscoveredEvent {
  constructor(
    public readonly databaseId: string,
    public readonly name: string,
    public readonly organizationId: string,
  ) {}
}

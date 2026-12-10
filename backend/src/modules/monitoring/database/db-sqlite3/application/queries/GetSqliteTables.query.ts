export class GetSqliteTablesQuery {
  constructor(
    public readonly databaseId: string,
    public readonly organizationId: string,
  ) {}
}

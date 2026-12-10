export class GetSqliteLocksQuery {
  constructor(
    public readonly databaseId: string,
    public readonly organizationId: string,
  ) {}
}

export class QuerySqliteDatabasesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly status?: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}

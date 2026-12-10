export class GetSqlitePragmasQuery {
  constructor(
    public readonly databaseId: string,
    public readonly organizationId: string,
  ) {}
}

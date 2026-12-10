export class GetSqliteDatabaseQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}

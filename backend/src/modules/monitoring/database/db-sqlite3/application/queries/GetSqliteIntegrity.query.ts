export class GetSqliteIntegrityQuery {
  constructor(
    public readonly databaseId: string,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
  ) {}
}

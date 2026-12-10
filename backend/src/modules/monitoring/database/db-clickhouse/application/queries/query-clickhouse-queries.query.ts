export class QueryClickHouseQueriesQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly queryKind?: string,
    public readonly limit: number = 50,
  ) {}
}

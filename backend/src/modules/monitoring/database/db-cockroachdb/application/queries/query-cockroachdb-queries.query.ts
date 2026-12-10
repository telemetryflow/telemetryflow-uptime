export class QueryCockroachdbQueriesQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly sort: string = "count",
    public readonly limit: number = 50,
  ) {}
}

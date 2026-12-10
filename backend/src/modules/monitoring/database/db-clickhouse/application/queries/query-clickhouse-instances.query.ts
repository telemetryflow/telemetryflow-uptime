export class QueryClickHouseInstancesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page: number = 1,
    public readonly limit: number = 20,
    public readonly status?: string,
    public readonly clusterName?: string,
    public readonly sortBy: string = "createdAt",
    public readonly sortOrder: "ASC" | "DESC" = "DESC",
  ) {}
}

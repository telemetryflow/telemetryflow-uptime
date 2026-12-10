export class QueryClickHouseTablesQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly database?: string,
  ) {}
}

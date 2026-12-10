export class QueryClickHouseTablePartsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly database: string,
    public readonly table: string,
  ) {}
}

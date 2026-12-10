export class GetTopSQLQuery {
  constructor(
    public readonly organizationId: string,
    public readonly clusterId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly limit?: number,
  ) {}
}

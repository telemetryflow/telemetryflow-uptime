export class QueryLogsQuery {
  constructor(
    public readonly from: string,
    public readonly to: string,
    public readonly organizationId: string,
    public readonly level?: string,
    public readonly search?: string,
    public readonly limit?: number,
    public readonly offset?: number,
  ) {}
}

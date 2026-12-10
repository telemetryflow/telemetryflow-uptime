export class QueryMetricsQuery {
  constructor(
    public readonly metric: string,
    public readonly from: string,
    public readonly to: string,
    public readonly organizationId: string,
    public readonly step?: string,
    public readonly filters?: Record<string, string>,
  ) {}
}

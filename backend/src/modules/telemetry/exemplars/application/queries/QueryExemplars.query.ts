export class QueryExemplarsQuery {
  constructor(
    public readonly from: string,
    public readonly to: string,
    public readonly organizationId: string,
    public readonly metricName?: string,
    public readonly traceId?: string,
    public readonly serviceName?: string,
  ) {}
}

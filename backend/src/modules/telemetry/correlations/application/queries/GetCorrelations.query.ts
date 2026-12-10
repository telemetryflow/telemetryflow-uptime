export class GetCorrelationsQuery {
  constructor(
    public readonly from: string,
    public readonly to: string,
    public readonly organizationId: string,
    public readonly traceId?: string,
    public readonly logId?: string,
    public readonly metricName?: string,
  ) {}
}

export class QueryTracesQuery {
  constructor(
    public readonly from: string,
    public readonly to: string,
    public readonly organizationId: string,
    public readonly service?: string,
    public readonly operation?: string,
    public readonly traceId?: string,
  ) {}
}

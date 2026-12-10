export class GetTraceByIdQuery {
  constructor(
    public readonly traceId: string,
    public readonly organizationId: string,
  ) {}
}

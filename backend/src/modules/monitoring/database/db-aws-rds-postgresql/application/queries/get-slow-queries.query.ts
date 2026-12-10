export class GetSlowQueriesQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly timeStart?: Date,
    public readonly timeEnd?: Date,
    public readonly minQueryTimeMs?: number,
    public readonly databaseName?: string,
    public readonly user?: string,
    public readonly logLevel?: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}

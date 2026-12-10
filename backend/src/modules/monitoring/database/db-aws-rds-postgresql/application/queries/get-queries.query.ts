export class GetQueriesQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly page?: number,
    public readonly limit?: number,
    public readonly sortBy?: string,
    public readonly sortOrder?: 'asc' | 'desc',
    public readonly timeStart?: Date,
    public readonly timeEnd?: Date,
    public readonly minLatencyMs?: number,
    public readonly databaseName?: string,
    public readonly user?: string,
  ) {}
}

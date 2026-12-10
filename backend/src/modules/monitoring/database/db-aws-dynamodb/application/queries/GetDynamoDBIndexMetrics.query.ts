export class GetDynamoDBIndexMetricsQuery {
  constructor(
    public readonly tableId: string,
    public readonly organizationId: string,
    public readonly indexName?: string,
    public readonly startTime?: Date,
    public readonly endTime?: Date,
  ) {}
}

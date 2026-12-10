export class GetDynamoDBStreamsQuery {
  constructor(
    public readonly tableId: string,
    public readonly organizationId: string,
    public readonly startTime?: Date,
    public readonly endTime?: Date,
  ) {}
}

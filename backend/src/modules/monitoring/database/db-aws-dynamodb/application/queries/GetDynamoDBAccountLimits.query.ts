export class GetDynamoDBAccountLimitsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly instanceId: string,
    public readonly region: string,
    public readonly startTime?: Date,
    public readonly endTime?: Date,
  ) {}
}

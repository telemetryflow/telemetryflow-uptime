export class DynamoDBThrottleSpikeEvent {
  public readonly occurredAt: Date;
  constructor(
    public readonly tableId: string,
    public readonly organizationId: string,
    public readonly tableName: string,
    public readonly throttleType: 'READ' | 'WRITE',
    public readonly count: number,
    public readonly windowSeconds: number,
  ) { this.occurredAt = new Date(); }
}

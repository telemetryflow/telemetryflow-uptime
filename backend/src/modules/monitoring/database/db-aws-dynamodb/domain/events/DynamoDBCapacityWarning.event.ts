export class DynamoDBCapacityWarningEvent {
  public readonly occurredAt: Date;
  constructor(
    public readonly tableId: string,
    public readonly organizationId: string,
    public readonly tableName: string,
    public readonly metric: string,
    public readonly utilization: number,
    public readonly threshold: number,
  ) { this.occurredAt = new Date(); }
}

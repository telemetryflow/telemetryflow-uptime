export class DynamoDBTableConfigChangedEvent {
  public readonly occurredAt: Date;
  constructor(
    public readonly tableId: string,
    public readonly organizationId: string,
    public readonly tableName: string,
    public readonly changes: Array<{ field: string; oldValue: unknown; newValue: unknown }>,
  ) { this.occurredAt = new Date(); }
}

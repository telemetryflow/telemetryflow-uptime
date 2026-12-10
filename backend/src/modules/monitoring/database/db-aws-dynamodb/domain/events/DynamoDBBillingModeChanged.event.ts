export class DynamoDBBillingModeChangedEvent {
  public readonly occurredAt: Date;
  constructor(
    public readonly tableId: string,
    public readonly organizationId: string,
    public readonly tableName: string,
    public readonly oldMode: string,
    public readonly newMode: string,
  ) { this.occurredAt = new Date(); }
}

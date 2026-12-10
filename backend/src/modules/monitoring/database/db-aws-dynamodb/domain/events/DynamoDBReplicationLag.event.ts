export class DynamoDBReplicationLagEvent {
  public readonly occurredAt: Date;
  constructor(
    public readonly tableId: string,
    public readonly organizationId: string,
    public readonly tableName: string,
    public readonly region: string,
    public readonly lagMs: number,
  ) { this.occurredAt = new Date(); }
}

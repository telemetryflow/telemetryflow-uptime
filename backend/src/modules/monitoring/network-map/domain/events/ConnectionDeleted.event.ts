export class ConnectionDeletedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly connectionId: string,
    public readonly organizationId: string,
    public readonly sourceNodeId: string,
    public readonly targetNodeId: string,
  ) {
    this.occurredAt = new Date();
  }
}

export class NodeDeletedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly nodeId: string,
    public readonly organizationId: string,
  ) {
    this.occurredAt = new Date();
  }
}

export class NodeUpdatedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly nodeId: string,
    public readonly organizationId: string,
    public readonly updatedFields: string[],
  ) {
    this.occurredAt = new Date();
  }
}

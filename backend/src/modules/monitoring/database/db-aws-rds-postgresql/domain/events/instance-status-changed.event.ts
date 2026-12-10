export class InstanceStatusChangedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly dbInstanceIdentifier: string,
    public readonly previousStatus: string,
    public readonly newStatus: string,
  ) {
    this.occurredAt = new Date();
  }
}

/**
 * InstanceStatusChangedEvent
 *
 * Raised when the health status of a database instance transitions.
 */
export class InstanceStatusChangedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly previousStatus: string,
    public readonly newStatus: string,
  ) {
    this.occurredAt = new Date();
  }
}

/**
 * InstanceDeregisteredEvent
 *
 * Raised when a PostgreSQL database instance is deregistered (soft-deleted).
 */
export class InstanceDeregisteredEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly name: string,
  ) {
    this.occurredAt = new Date();
  }
}

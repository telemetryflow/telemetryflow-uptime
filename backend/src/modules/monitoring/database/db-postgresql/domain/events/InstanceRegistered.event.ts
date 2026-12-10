/**
 * InstanceRegisteredEvent
 *
 * Raised when a new PostgreSQL database instance is registered in the system.
 */
export class InstanceRegisteredEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly name: string,
    public readonly host: string,
    public readonly port: number,
  ) {
    this.occurredAt = new Date();
  }
}

/**
 * InstanceUnhealthyEvent
 *
 * Raised when an instance transitions to an unhealthy state (degraded or unreachable).
 */
export class InstanceUnhealthyEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly status: string,
    public readonly reason?: string,
  ) {
    this.occurredAt = new Date();
  }
}

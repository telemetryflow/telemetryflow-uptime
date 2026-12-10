/**
 * ReplicationLagCriticalEvent
 *
 * Raised when a replication slot's lag exceeds the critical threshold.
 */
export class ReplicationLagCriticalEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly slotName: string,
    public readonly lagSeconds: number,
    public readonly lagBytes: number,
  ) {
    this.occurredAt = new Date();
  }
}

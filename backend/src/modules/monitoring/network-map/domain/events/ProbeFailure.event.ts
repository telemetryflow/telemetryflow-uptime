/**
 * Raised when a synthetic/reachability probe against a network target fails for
 * a number of consecutive attempts. Consumed by the alerting bridge to fire a
 * CRITICAL alert.
 */
export class ProbeFailureEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly targetId: string,
    public readonly targetName: string,
    public readonly probeType: string,
    public readonly consecutiveFailures: number,
    public readonly workspaceId?: string,
  ) {
    this.occurredAt = new Date();
  }
}

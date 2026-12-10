/**
 * Raised when a firewall device's session-table utilisation crosses the
 * exhaustion threshold (default 80%). Consumed by the alerting bridge to fire a
 * WARNING alert.
 */
export class SessionTableExhaustionEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly deviceId: string,
    public readonly utilizationPct: number,
    public readonly threshold: number,
    public readonly activeSessions: number,
    public readonly sessionLimit: number,
    public readonly tenantId?: string,
  ) {
    this.occurredAt = new Date();
  }
}

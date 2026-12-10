/**
 * Raised when an interface link crosses its utilisation threshold (derived from
 * IF-MIB counter deltas). Consumed by the alerting bridge to fire a WARNING or
 * CRITICAL alert depending on how far over threshold the link is running.
 */
export class LinkSaturationEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly deviceId: string,
    public readonly deviceName: string,
    public readonly ifName: string,
    public readonly direction: "in" | "out",
    public readonly utilizationPct: number,
    public readonly thresholdPct: number,
    public readonly workspaceId?: string,
  ) {
    this.occurredAt = new Date();
  }
}

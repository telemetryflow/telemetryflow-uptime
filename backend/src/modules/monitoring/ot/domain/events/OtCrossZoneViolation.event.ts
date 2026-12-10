/**
 * Raised when an OT alarm of type 'cross_zone_violation' is ingested — traffic
 * crossing a Purdue zone boundary that policy forbids. Consumed by the alerting
 * bridge to fire a CRITICAL alert.
 */
export class OtCrossZoneViolationEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly deviceId: string,
    public readonly deviceName: string,
    public readonly purdueLevel: number,
    public readonly message: string,
    public readonly tagName?: string,
  ) {
    this.occurredAt = new Date();
  }
}

/**
 * Raised when an interface transitions up/down repeatedly (link flapping) within
 * a short window, based on ifOperStatus changes from IF-MIB polling. Consumed by
 * the alerting bridge to fire a WARNING alert.
 */
export class InterfaceFlapEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly deviceId: string,
    public readonly deviceName: string,
    public readonly ifName: string,
    public readonly flapCount: number,
    public readonly windowSeconds: number,
    public readonly workspaceId?: string,
  ) {
    this.occurredAt = new Date();
  }
}

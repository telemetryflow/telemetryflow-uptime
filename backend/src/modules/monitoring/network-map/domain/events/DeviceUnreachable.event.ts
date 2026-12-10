/**
 * Raised when a monitored network device stops responding to SNMP/ICMP polls
 * for a number of consecutive cycles. Consumed by the alerting bridge to fire
 * a CRITICAL alert.
 */
export class DeviceUnreachableEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly deviceId: string,
    public readonly organizationId: string,
    public readonly deviceName: string,
    public readonly consecutiveFailures: number,
    public readonly ipAddress?: string,
    public readonly lastSeenAt?: Date,
    public readonly workspaceId?: string,
  ) {
    this.occurredAt = new Date();
  }
}

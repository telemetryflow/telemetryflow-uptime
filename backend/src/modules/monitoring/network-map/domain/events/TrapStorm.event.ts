/**
 * Raised when a device emits an abnormal burst of SNMP traps within a short
 * window (indicative of instability or a cascading fault). Consumed by the
 * alerting bridge to fire a CRITICAL alert.
 */
export class TrapStormEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly deviceId: string,
    public readonly deviceName: string,
    public readonly trapCount: number,
    public readonly windowSeconds: number,
    public readonly thresholdCount: number,
    public readonly workspaceId?: string,
  ) {
    this.occurredAt = new Date();
  }
}

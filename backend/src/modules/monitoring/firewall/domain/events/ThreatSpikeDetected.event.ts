/**
 * Raised when a single firewall device emits more than the configured threshold
 * of threat events within a one-minute window. Consumed by the alerting bridge
 * to fire a CRITICAL alert.
 */
export class ThreatSpikeDetectedEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly deviceId: string,
    public readonly eventsPerMinute: number,
    public readonly threshold: number,
    public readonly vendor?: string,
    public readonly tenantId?: string,
  ) {
    this.occurredAt = new Date();
  }
}

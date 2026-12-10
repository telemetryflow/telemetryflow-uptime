/**
 * Raised when an OT device is reported down (e.g. an alarm of type
 * 'device_down'). Consumed by the alerting bridge to fire a CRITICAL alert.
 */
export class OtDeviceDownEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly organizationId: string,
    public readonly deviceId: string,
    public readonly deviceName: string,
    public readonly purdueLevel: number,
    public readonly message: string,
  ) {
    this.occurredAt = new Date();
  }
}

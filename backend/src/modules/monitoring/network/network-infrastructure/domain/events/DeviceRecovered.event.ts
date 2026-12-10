/**
 * Raised when a device that was previously `down` rolls back up to `ok`
 * (no longer all-sensors-errored). Derived from the sensor states. Consumed by
 * the alerting bridge to fire an INFO recovery alert.
 */
export class DeviceRecoveredEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly deviceId: string,
    public readonly organizationId: string,
    public readonly deviceName: string,
    public readonly totalSensors: number,
    public readonly workspaceId?: string,
  ) {
    this.occurredAt = new Date();
  }
}

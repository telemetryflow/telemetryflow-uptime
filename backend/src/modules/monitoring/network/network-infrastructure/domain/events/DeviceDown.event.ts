/**
 * Raised when a device rolls up to `down` — ALL of its sensors are in the
 * `error` state (or the device has no recent readings). Derived from the sensor
 * states, so one device-level alert stands in for a storm of per-sensor errors.
 * Consumed by the alerting bridge to fire a CRITICAL alert.
 */
export class DeviceDownEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly deviceId: string,
    public readonly organizationId: string,
    public readonly deviceName: string,
    /** Number of sensors on the device in `error` at rollup time. */
    public readonly erroredSensors: number,
    public readonly totalSensors: number,
    public readonly workspaceId?: string,
  ) {
    this.occurredAt = new Date();
  }
}

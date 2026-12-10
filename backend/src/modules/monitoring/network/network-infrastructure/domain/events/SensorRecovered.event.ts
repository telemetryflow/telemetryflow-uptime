/**
 * Raised when a sensor returns to the `ok` state from `warning`/`error` (its
 * latest reading clears the hysteresis band = threshold × CLEAR_FACTOR).
 * Consumed by the alerting bridge to fire an INFO recovery alert.
 */
export class SensorRecoveredEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly sensorId: string,
    public readonly organizationId: string,
    public readonly deviceId: string,
    public readonly deviceName: string,
    public readonly sensorName: string,
    public readonly sensorType: string,
    public readonly value: number,
    /** The state the sensor recovered from (`warning` | `error`). */
    public readonly previousStatus: string,
    public readonly unit: string,
    public readonly workspaceId?: string,
  ) {
    this.occurredAt = new Date();
  }
}

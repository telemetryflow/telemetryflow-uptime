/**
 * Raised when a sensor transitions INTO the `error` state (its latest reading
 * breaches the error threshold per its threshold direction, confirmed over the
 * required number of consecutive samples). Consumed by the alerting bridge to
 * fire a CRITICAL alert.
 */
export class SensorErrorEvent {
  public readonly occurredAt: Date;

  constructor(
    public readonly sensorId: string,
    public readonly organizationId: string,
    public readonly deviceId: string,
    public readonly deviceName: string,
    public readonly sensorName: string,
    public readonly sensorType: string,
    public readonly value: number,
    public readonly threshold: number,
    public readonly unit: string,
    public readonly workspaceId?: string,
  ) {
    this.occurredAt = new Date();
  }
}

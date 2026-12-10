/**
 * Raised when a sensor transitions INTO the `warning` state (its latest reading
 * breaches the warning threshold per its threshold direction, confirmed over the
 * required number of consecutive samples). Consumed by the alerting bridge to
 * fire a WARNING alert.
 */
export class SensorWarningEvent {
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

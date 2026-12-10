/**
 * Value Object representing a single CloudWatch metric data point
 * for an RDS PostgreSQL instance.
 */
export class CloudWatchMetric {
  constructor(
    public readonly timestamp: Date,
    public readonly metricName: string,
    public readonly value: number,
    public readonly unit: string,
    public readonly instanceIdentifier: string,
    public readonly dimensions: Record<string, string> = {},
  ) {}

  /**
   * Check if the value represents a percentage (0-100).
   */
  get isPercentage(): boolean {
    return this.unit === "Percent";
  }

  /**
   * Check if the value represents bytes.
   */
  get isBytes(): boolean {
    return this.unit === "Bytes";
  }

  /**
   * Check if the value represents a rate (per second).
   */
  get isRate(): boolean {
    return (
      this.unit === "Count/Second" ||
      this.unit === "Bytes/Second"
    );
  }

  /**
   * Check if the value represents time (seconds).
   */
  get isTime(): boolean {
    return this.unit === "Seconds";
  }

  /**
   * Convert to a flat metric record for ClickHouse insertion.
   */
  toMetricRecord(): {
    timestamp: string;
    metric_name: string;
    value: number;
    unit: string;
    instance_identifier: string;
    dimensions: Record<string, string>;
  } {
    return {
      timestamp: this.timestamp.toISOString(),
      metric_name: this.metricName,
      value: this.value,
      unit: this.unit,
      instance_identifier: this.instanceIdentifier,
      dimensions: this.dimensions,
    };
  }

  /**
   * Create from a raw CloudWatch GetMetricData response value.
   */
  static fromCloudWatchResponse(
    timestamp: Date,
    value: number,
    metricName: string,
    instanceIdentifier: string,
    unit?: string,
    dimensions?: Record<string, string>,
  ): CloudWatchMetric {
    return new CloudWatchMetric(
      timestamp,
      metricName,
      value,
      unit ?? "None",
      instanceIdentifier,
      dimensions ?? {},
    );
  }
}

/**
 * Value Object representing a Performance Insights metric result.
 */
export class PerformanceInsightsResult {
  constructor(
    public readonly key: string,
    public readonly metricName: string,
    public readonly dimensionGroup?: string,
    public readonly dimensionValue?: string,
    public readonly dataPoints: ReadonlyArray<{
      timestamp: Date;
      value: number;
    }> = [],
  ) {}

  /**
   * Get the average value across all data points.
   */
  get averageValue(): number {
    if (this.dataPoints.length === 0) return 0;
    const sum = this.dataPoints.reduce((acc, dp) => acc + dp.value, 0);
    return sum / this.dataPoints.length;
  }

  /**
   * Get the maximum value across all data points.
   */
  get maxValue(): number {
    if (this.dataPoints.length === 0) return 0;
    return Math.max(...this.dataPoints.map((dp) => dp.value));
  }

  /**
   * Get the minimum value across all data points.
   */
  get minValue(): number {
    if (this.dataPoints.length === 0) return 0;
    return Math.min(...this.dataPoints.map((dp) => dp.value));
  }

  /**
   * Get the total value (sum of all data points).
   */
  get totalValue(): number {
    return this.dataPoints.reduce((acc, dp) => acc + dp.value, 0);
  }

  /**
   * Check if this result has any data points.
   */
  get hasData(): boolean {
    return this.dataPoints.length > 0;
  }

  /**
   * Check if this result is grouped by a dimension.
   */
  get isGrouped(): boolean {
    return !!this.dimensionGroup;
  }

  /**
   * Check if this result is for a specific SQL query.
   */
  get isSqlGrouped(): boolean {
    return this.dimensionGroup === "db.sql";
  }

  /**
   * Check if this result is for wait events.
   */
  get isWaitEventGrouped(): boolean {
    return (
      this.dimensionGroup === "db.wait_event" ||
      this.dimensionGroup === "db.wait_event_type"
    );
  }

  equals(other: PerformanceInsightsResult): boolean {
    return this.key === other.key;
  }
}

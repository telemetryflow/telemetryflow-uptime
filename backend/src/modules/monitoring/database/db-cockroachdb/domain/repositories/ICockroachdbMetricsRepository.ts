/* istanbul ignore file */
export interface TimeSeriesPoint {
  timestamp: string;
  value: number;
}

export interface MetricSeries {
  metricName: string;
  labels: Record<string, string>;
  points: TimeSeriesPoint[];
}

export interface ICockroachdbMetricsRepository {
  queryTimeSeries(
    orgId: string,
    instanceId: string,
    metricNames: string[],
    from: Date,
    to: Date,
    step: number,
  ): Promise<MetricSeries[]>;

  queryLatestByNode(
    orgId: string,
    instanceId: string,
  ): Promise<Record<string, Record<string, number>>>;

  queryRangeHeatmap(
    orgId: string,
    instanceId: string,
  ): Promise<Record<string, Record<string, number>>>;
}

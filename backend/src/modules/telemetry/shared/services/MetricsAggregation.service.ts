import { Injectable, Inject, Logger } from "@nestjs/common";
import {
  METRICS_REPOSITORY,
  IMetricsRepository,
  MetricQueryFilter,
} from "../../metrics/domain/repositories/IMetricsRepository";

export type AggregationInterval = "1m" | "5m" | "15m" | "1h" | "6h" | "1d";

export interface AggregatedMetric {
  timestamp: Date;
  metricName: string;
  labels: Record<string, string>;
  avg: number;
  min: number;
  max: number;
  sum: number;
  count: number;
  p50?: number;
  p90?: number;
  p95?: number;
  p99?: number;
}

export interface HistogramBucket {
  le: number;
  count: number;
}

export interface HistogramData {
  metricName: string;
  labels: Record<string, string>;
  buckets: HistogramBucket[];
  sum: number;
  count: number;
  timestamp: Date;
}

export interface CardinalityReport {
  metricName: string;
  labelCardinality: Record<string, number>;
  totalSeries: number;
  estimatedStorage: string;
}

@Injectable()
export class MetricsAggregationService {
  private readonly logger = new Logger(MetricsAggregationService.name);

  constructor(
    @Inject(METRICS_REPOSITORY)
    private readonly metricsRepository: IMetricsRepository,
  ) {}

  /**
   * Aggregate metrics over a time range with specified interval
   */
  async aggregate(
    filter: MetricQueryFilter,
    interval: AggregationInterval,
    includePercentiles: boolean = false,
  ): Promise<AggregatedMetric[]> {
    this.logger.debug(
      `Aggregating metrics ${filter.metricName} with interval ${interval}`,
    );

    // This would use ClickHouse aggregation functions
    // For now, return a placeholder implementation
    const intervalMs = this.intervalToMs(interval);
    const result = await this.metricsRepository.query(filter, 10000);

    // Group by interval
    const groups = new Map<string, typeof result.metrics>();

    for (const metric of result.metrics) {
      const bucketTime = new Date(
        Math.floor(metric.timestamp.getTime() / intervalMs) * intervalMs,
      );
      const key = `${bucketTime.toISOString()}_${JSON.stringify(metric.labels)}`;

      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(metric);
    }

    const aggregated: AggregatedMetric[] = [];

    for (const [key, metrics] of groups.entries()) {
      const values = metrics.map((m) => m.value);
      const sortedValues = [...values].sort((a, b) => a - b);

      const agg: AggregatedMetric = {
        timestamp: new Date(key.split("_")[0]),
        metricName: metrics[0].metricName,
        labels: metrics[0].labels,
        avg: values.reduce((a, b) => a + b, 0) / values.length,
        min: Math.min(...values),
        max: Math.max(...values),
        sum: values.reduce((a, b) => a + b, 0),
        count: values.length,
      };

      if (includePercentiles && values.length > 0) {
        agg.p50 = this.percentile(sortedValues, 50);
        agg.p90 = this.percentile(sortedValues, 90);
        agg.p95 = this.percentile(sortedValues, 95);
        agg.p99 = this.percentile(sortedValues, 99);
      }

      aggregated.push(agg);
    }

    return aggregated.sort(
      (a, b) => a.timestamp.getTime() - b.timestamp.getTime(),
    );
  }

  /**
   * Get histogram data for a metric
   */
  async getHistogram(
    filter: MetricQueryFilter,
    buckets: number[] = [
      0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10,
    ],
  ): Promise<HistogramData[]> {
    this.logger.debug(`Getting histogram for ${filter.metricName}`);

    // This would query histogram metrics from ClickHouse
    // Histograms in Prometheus format have _bucket, _sum, _count suffixes
    const result = await this.metricsRepository.query(filter, 10000);

    // Group by labels and calculate bucket counts
    const groups = new Map<string, number[]>();

    for (const metric of result.metrics) {
      const key = JSON.stringify(metric.labels);
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key)!.push(metric.value);
    }

    const histograms: HistogramData[] = [];

    for (const [labelsKey, values] of groups.entries()) {
      const sortedValues = [...values].sort((a, b) => a - b);
      const bucketCounts: HistogramBucket[] = buckets.map((le) => ({
        le,
        count: sortedValues.filter((v) => v <= le).length,
      }));

      // Add +Inf bucket
      bucketCounts.push({ le: Infinity, count: values.length });

      histograms.push({
        metricName: filter.metricName || "unknown",
        labels: JSON.parse(labelsKey),
        buckets: bucketCounts,
        sum: values.reduce((a, b) => a + b, 0),
        count: values.length,
        timestamp: new Date(),
      });
    }

    return histograms;
  }

  /**
   * Get cardinality report for metrics
   */
  async getCardinalityReport(
    organizationId: string,
  ): Promise<CardinalityReport[]> {
    this.logger.debug(`Getting cardinality report for org ${organizationId}`);

    const metricNames =
      await this.metricsRepository.getMetricNames(organizationId);
    const reports: CardinalityReport[] = [];

    for (const metricName of metricNames) {
      const labels = await this.metricsRepository.getLabels(
        metricName,
        organizationId,
      );

      const labelCardinality: Record<string, number> = {};
      let totalSeries = 1;

      for (const [labelName, values] of Object.entries(labels)) {
        labelCardinality[labelName] = values.length;
        totalSeries *= values.length;
      }

      reports.push({
        metricName,
        labelCardinality,
        totalSeries,
        estimatedStorage: this.estimateStorage(totalSeries),
      });
    }

    return reports.sort((a, b) => b.totalSeries - a.totalSeries);
  }

  /**
   * Rate calculation over time
   */
  async rate(
    filter: MetricQueryFilter,
    interval: AggregationInterval,
  ): Promise<AggregatedMetric[]> {
    const aggregated = await this.aggregate(filter, interval);

    // Calculate rate (difference / interval)
    const intervalSeconds = this.intervalToMs(interval) / 1000;
    const rates: AggregatedMetric[] = [];

    for (let i = 1; i < aggregated.length; i++) {
      const current = aggregated[i];
      const previous = aggregated[i - 1];

      const rate = (current.sum - previous.sum) / intervalSeconds;

      rates.push({
        ...current,
        avg: rate,
        min: rate,
        max: rate,
        sum: rate * intervalSeconds,
        count: 1,
      });
    }

    return rates;
  }

  /**
   * Increase calculation (monotonic counter difference)
   */
  async increase(
    filter: MetricQueryFilter,
    interval: AggregationInterval,
  ): Promise<AggregatedMetric[]> {
    const aggregated = await this.aggregate(filter, interval);
    const increases: AggregatedMetric[] = [];

    for (let i = 1; i < aggregated.length; i++) {
      const current = aggregated[i];
      const previous = aggregated[i - 1];

      // Handle counter resets
      let increase = current.sum - previous.sum;
      if (increase < 0) {
        increase = current.sum; // Counter reset detected
      }

      increases.push({
        ...current,
        avg: increase,
        min: increase,
        max: increase,
        sum: increase,
        count: 1,
      });
    }

    return increases;
  }

  private intervalToMs(interval: AggregationInterval): number {
    switch (interval) {
      case "1m":
        return 60 * 1000;
      case "5m":
        return 5 * 60 * 1000;
      case "15m":
        return 15 * 60 * 1000;
      case "1h":
        return 60 * 60 * 1000;
      case "6h":
        return 6 * 60 * 60 * 1000;
      case "1d":
        return 24 * 60 * 60 * 1000;
      default:
        return 60 * 1000;
    }
  }

  private percentile(sortedValues: number[], p: number): number {
    if (sortedValues.length === 0) return 0;
    const index = Math.ceil((p / 100) * sortedValues.length) - 1;
    return sortedValues[Math.max(0, Math.min(index, sortedValues.length - 1))];
  }

  private estimateStorage(series: number): string {
    // Rough estimate: 2 bytes per sample, 1 sample per 15s, 24h retention = 5760 samples
    const bytesPerSeries = 2 * 5760;
    const totalBytes = series * bytesPerSeries;

    if (totalBytes < 1024) return `${totalBytes} B`;
    if (totalBytes < 1024 * 1024) return `${(totalBytes / 1024).toFixed(2)} KB`;
    if (totalBytes < 1024 * 1024 * 1024)
      return `${(totalBytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(totalBytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
}

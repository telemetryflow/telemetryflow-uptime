import { Injectable, Inject, Logger } from "@nestjs/common";
import {
  TRACES_REPOSITORY,
  ITracesRepository,
  TraceQueryFilter,
  Span,
} from "../../traces/domain/repositories/ITracesRepository";

export interface LatencyPercentiles {
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  p99: number;
  p999: number;
  avg: number;
  min: number;
  max: number;
  count: number;
}

export interface LatencyHistogram {
  bucket: string;
  bucketMs: number;
  count: number;
  percentage: number;
}

export interface ServiceLatency {
  serviceName: string;
  operation?: string;
  percentiles: LatencyPercentiles;
  errorRate: number;
  throughput: number;
}

export interface TraceComparison {
  traceA: {
    id: string;
    duration: number;
    spanCount: number;
    services: string[];
  };
  traceB: {
    id: string;
    duration: number;
    spanCount: number;
    services: string[];
  };
  differences: {
    serviceName: string;
    operation: string;
    durationDiffMs: number;
    durationDiffPercent: number;
    presentInA: boolean;
    presentInB: boolean;
  }[];
}

export interface FlameGraphNode {
  name: string;
  value: number;
  children: FlameGraphNode[];
  metadata?: {
    spanId: string;
    serviceName: string;
    statusCode: string;
  };
}

export interface CriticalPath {
  spans: {
    spanId: string;
    spanName: string;
    serviceName: string;
    durationMs: number;
    percentOfTotal: number;
  }[];
  totalDurationMs: number;
}

@Injectable()
export class TracesAnalysisService {
  private readonly logger = new Logger(TracesAnalysisService.name);

  constructor(
    @Inject(TRACES_REPOSITORY)
    private readonly tracesRepository: ITracesRepository,
  ) {}

  /**
   * Get detailed latency percentiles for a service/operation
   */
  async getLatencyPercentiles(
    filter: TraceQueryFilter,
  ): Promise<LatencyPercentiles> {
    this.logger.debug(
      `Getting latency percentiles for ${filter.serviceName || "all services"}`,
    );

    const result = await this.tracesRepository.query(filter, 10000);
    const durations = result.traces.map((s) => s.durationNs / 1_000_000); // Convert to ms

    if (durations.length === 0) {
      return {
        p50: 0,
        p75: 0,
        p90: 0,
        p95: 0,
        p99: 0,
        p999: 0,
        avg: 0,
        min: 0,
        max: 0,
        count: 0,
      };
    }

    const sorted = [...durations].sort((a, b) => a - b);

    return {
      p50: this.percentile(sorted, 50),
      p75: this.percentile(sorted, 75),
      p90: this.percentile(sorted, 90),
      p95: this.percentile(sorted, 95),
      p99: this.percentile(sorted, 99),
      p999: this.percentile(sorted, 99.9),
      avg: durations.reduce((a, b) => a + b, 0) / durations.length,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      count: durations.length,
    };
  }

  /**
   * Get latency distribution histogram
   */
  async getLatencyHistogram(
    filter: TraceQueryFilter,
    buckets: number[] = [5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000],
  ): Promise<LatencyHistogram[]> {
    const result = await this.tracesRepository.query(filter, 10000);
    const durations = result.traces.map((s) => s.durationNs / 1_000_000);

    const total = durations.length;
    if (total === 0) return [];

    const histogram: LatencyHistogram[] = [];
    let prevBucket = 0;

    for (const bucket of buckets) {
      const count = durations.filter(
        (d) => d >= prevBucket && d < bucket,
      ).length;
      histogram.push({
        bucket:
          prevBucket === 0 ? `0-${bucket}ms` : `${prevBucket}-${bucket}ms`,
        bucketMs: bucket,
        count,
        percentage: (count / total) * 100,
      });
      prevBucket = bucket;
    }

    // Add overflow bucket
    const overflowCount = durations.filter((d) => d >= prevBucket).length;
    histogram.push({
      bucket: `>${prevBucket}ms`,
      bucketMs: Infinity,
      count: overflowCount,
      percentage: (overflowCount / total) * 100,
    });

    return histogram;
  }

  /**
   * Get latency by service with breakdown
   */
  async getServiceLatencies(
    organizationId: string,
    from: Date,
    to: Date,
    groupByOperation: boolean = false,
  ): Promise<ServiceLatency[]> {
    const services =
      await this.tracesRepository.getServiceNames(organizationId);
    const results: ServiceLatency[] = [];

    for (const serviceName of services) {
      const filter: TraceQueryFilter = {
        organizationId,
        serviceName,
        from,
        to,
      };

      if (groupByOperation) {
        const operations = await this.tracesRepository.getOperations(
          serviceName,
          organizationId,
        );

        for (const operation of operations) {
          const opFilter = { ...filter, spanName: operation };
          const percentiles = await this.getLatencyPercentiles(opFilter);
          const result = await this.tracesRepository.query(opFilter, 10000);

          const errorCount = result.traces.filter(
            (s) => s.statusCode === "ERROR",
          ).length;
          const timeRangeMs = to.getTime() - from.getTime();

          results.push({
            serviceName,
            operation,
            percentiles,
            errorRate: result.total > 0 ? (errorCount / result.total) * 100 : 0,
            throughput: result.total / (timeRangeMs / 1000 / 60), // requests per minute
          });
        }
      } else {
        const percentiles = await this.getLatencyPercentiles(filter);
        const result = await this.tracesRepository.query(filter, 10000);

        const errorCount = result.traces.filter(
          (s) => s.statusCode === "ERROR",
        ).length;
        const timeRangeMs = to.getTime() - from.getTime();

        results.push({
          serviceName,
          percentiles,
          errorRate: result.total > 0 ? (errorCount / result.total) * 100 : 0,
          throughput: result.total / (timeRangeMs / 1000 / 60),
        });
      }
    }

    return results.sort((a, b) => b.percentiles.p99 - a.percentiles.p99);
  }

  /**
   * Compare two traces to find differences
   */
  async compareTraces(
    traceIdA: string,
    traceIdB: string,
    organizationId: string,
  ): Promise<TraceComparison> {
    const [spansA, spansB] = await Promise.all([
      this.tracesRepository.getTrace(traceIdA, organizationId),
      this.tracesRepository.getTrace(traceIdB, organizationId),
    ]);

    const traceADuration =
      Math.max(...spansA.map((s) => s.durationNs)) / 1_000_000;
    const traceBDuration =
      Math.max(...spansB.map((s) => s.durationNs)) / 1_000_000;

    const servicesA = [...new Set(spansA.map((s) => s.serviceName))];
    const servicesB = [...new Set(spansB.map((s) => s.serviceName))];

    // Group spans by service+operation for comparison
    const groupA = this.groupSpansByOperation(spansA);
    const groupB = this.groupSpansByOperation(spansB);

    const differences: TraceComparison["differences"] = [];
    const allKeys = new Set([...groupA.keys(), ...groupB.keys()]);

    for (const key of allKeys) {
      const [serviceName, operation] = key.split("::");
      const spanA = groupA.get(key);
      const spanB = groupB.get(key);

      const durationA = spanA ? spanA.durationNs / 1_000_000 : 0;
      const durationB = spanB ? spanB.durationNs / 1_000_000 : 0;

      differences.push({
        serviceName,
        operation,
        durationDiffMs: durationB - durationA,
        durationDiffPercent:
          durationA > 0 ? ((durationB - durationA) / durationA) * 100 : 100,
        presentInA: !!spanA,
        presentInB: !!spanB,
      });
    }

    return {
      traceA: {
        id: traceIdA,
        duration: traceADuration,
        spanCount: spansA.length,
        services: servicesA,
      },
      traceB: {
        id: traceIdB,
        duration: traceBDuration,
        spanCount: spansB.length,
        services: servicesB,
      },
      differences: differences.sort(
        (a, b) => Math.abs(b.durationDiffMs) - Math.abs(a.durationDiffMs),
      ),
    };
  }

  /**
   * Generate flamegraph data for a trace
   */
  async getFlameGraph(
    traceId: string,
    organizationId: string,
  ): Promise<FlameGraphNode> {
    const spans = await this.tracesRepository.getTrace(traceId, organizationId);

    if (spans.length === 0) {
      return { name: "empty", value: 0, children: [] };
    }

    // Find root span (no parent)
    const rootSpan = spans.find((s) => !s.parentSpanId);
    if (!rootSpan) {
      // Use the span with the earliest timestamp as root
      const sorted = [...spans].sort(
        (a, b) => a.timestamp.getTime() - b.timestamp.getTime(),
      );
      return this.buildFlameGraphNode(sorted[0], spans);
    }

    return this.buildFlameGraphNode(rootSpan, spans);
  }

  /**
   * Find the critical path through a trace
   */
  async getCriticalPath(
    traceId: string,
    organizationId: string,
  ): Promise<CriticalPath> {
    const spans = await this.tracesRepository.getTrace(traceId, organizationId);

    if (spans.length === 0) {
      return { spans: [], totalDurationMs: 0 };
    }

    // Build span hierarchy
    const spanMap = new Map(spans.map((s) => [s.spanId, s]));
    const childMap = new Map<string, Span[]>();

    for (const span of spans) {
      if (span.parentSpanId) {
        const children = childMap.get(span.parentSpanId) || [];
        children.push(span);
        childMap.set(span.parentSpanId, children);
      }
    }

    // Find root span
    const rootSpan = spans.find((s) => !s.parentSpanId) || spans[0];

    // Find critical path (longest path from root to leaf)
    const criticalPath = this.findCriticalPath(rootSpan, childMap);
    const totalDuration =
      criticalPath.reduce((sum, s) => sum + s.durationNs, 0) / 1_000_000;

    return {
      spans: criticalPath.map((s) => ({
        spanId: s.spanId,
        spanName: s.spanName,
        serviceName: s.serviceName,
        durationMs: s.durationNs / 1_000_000,
        percentOfTotal: (s.durationNs / 1_000_000 / totalDuration) * 100,
      })),
      totalDurationMs: totalDuration,
    };
  }

  /**
   * Detect anomalies in trace latencies
   */
  async detectAnomalies(
    filter: TraceQueryFilter,
    threshold: number = 2, // Standard deviations from mean
  ): Promise<{ traceId: string; durationMs: number; zscore: number }[]> {
    const percentiles = await this.getLatencyPercentiles(filter);
    const result = await this.tracesRepository.query(filter, 1000);

    if (result.traces.length < 10) {
      return []; // Not enough data for statistical analysis
    }

    const durations = result.traces.map((s) => s.durationNs / 1_000_000);
    const stdDev = this.standardDeviation(durations);

    if (stdDev === 0) return [];

    return result.traces
      .filter((span) => {
        const durationMs = span.durationNs / 1_000_000;
        const zscore = Math.abs((durationMs - percentiles.avg) / stdDev);
        return zscore > threshold;
      })
      .map((span) => ({
        traceId: span.traceId,
        durationMs: span.durationNs / 1_000_000,
        zscore: Math.abs(
          (span.durationNs / 1_000_000 - percentiles.avg) / stdDev,
        ),
      }))
      .sort((a, b) => b.zscore - a.zscore);
  }

  private percentile(sortedValues: number[], p: number): number {
    if (sortedValues.length === 0) return 0;
    const index = Math.ceil((p / 100) * sortedValues.length) - 1;
    return sortedValues[Math.max(0, Math.min(index, sortedValues.length - 1))];
  }

  private standardDeviation(values: number[]): number {
    if (values.length === 0) return 0;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const squareDiffs = values.map((v) => Math.pow(v - mean, 2));
    return Math.sqrt(squareDiffs.reduce((a, b) => a + b, 0) / values.length);
  }

  private groupSpansByOperation(spans: Span[]): Map<string, Span> {
    const groups = new Map<string, Span>();
    for (const span of spans) {
      const key = `${span.serviceName}::${span.spanName}`;
      // Keep the slowest span for each operation
      const existing = groups.get(key);
      if (!existing || span.durationNs > existing.durationNs) {
        groups.set(key, span);
      }
    }
    return groups;
  }

  private buildFlameGraphNode(span: Span, allSpans: Span[]): FlameGraphNode {
    const children = allSpans.filter((s) => s.parentSpanId === span.spanId);

    return {
      name: `${span.serviceName}::${span.spanName}`,
      value: span.durationNs / 1_000_000,
      metadata: {
        spanId: span.spanId,
        serviceName: span.serviceName,
        statusCode: span.statusCode,
      },
      children: children.map((child) =>
        this.buildFlameGraphNode(child, allSpans),
      ),
    };
  }

  private findCriticalPath(span: Span, childMap: Map<string, Span[]>): Span[] {
    const children = childMap.get(span.spanId) || [];

    if (children.length === 0) {
      return [span];
    }

    // Find the child with the longest critical path
    let longestPath: Span[] = [];
    let longestDuration = 0;

    for (const child of children) {
      const childPath = this.findCriticalPath(child, childMap);
      const childDuration = childPath.reduce((sum, s) => sum + s.durationNs, 0);

      if (childDuration > longestDuration) {
        longestDuration = childDuration;
        longestPath = childPath;
      }
    }

    return [span, ...longestPath];
  }
}

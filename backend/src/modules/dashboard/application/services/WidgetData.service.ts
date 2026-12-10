import { Injectable, Inject, Logger } from "@nestjs/common";
import { WidgetType, WidgetConfigProps } from "../../domain";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  IAlertInstanceRepository,
  ALERT_INSTANCE_REPOSITORY,
} from "@/modules/alerting/domain/repositories/IAlertInstanceRepository";
import { AlertInstanceStatus } from "@/modules/alerting/domain/aggregates/AlertInstance";
import { TELEMETRYFLOW_SOFT_LIMIT, TELEMETRYFLOW_HARD_LIMIT } from "@/shared/constants/telemetry-limits";
import { MetricsCache, getModuleCache } from "@/shared/cache/MetricsCache";

/**
 * Time series data point
 */
export interface TimeSeriesDataPoint {
  timestamp: number;
  value: number;
}

/**
 * Time series with metadata
 */
export interface TimeSeriesData {
  metric: string;
  labels: Record<string, string>;
  values: TimeSeriesDataPoint[];
}

/**
 * Table data structure
 */
export interface TableData {
  columns: { key: string; label: string; type: string }[];
  rows: Record<string, unknown>[];
}

/**
 * Stat/Gauge data
 */
export interface StatData {
  value: number;
  previousValue?: number;
  unit?: string;
  trend?: "up" | "down" | "stable";
  trendPercent?: number;
}

/**
 * Pie/Bar chart data
 */
export interface ChartData {
  labels: string[];
  datasets: {
    label: string;
    data: number[];
    backgroundColor?: string[];
  }[];
}

/**
 * Heatmap data
 */
export interface HeatmapData {
  xLabels: string[];
  yLabels: string[];
  values: number[][];
}

/**
 * Log entry
 */
export interface LogEntry {
  timestamp: Date;
  level: string;
  message: string;
  labels: Record<string, string>;
  traceId?: string;
  spanId?: string;
}

/**
 * Trace span
 */
export interface TraceSpan {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  operationName: string;
  serviceName: string;
  startTime: number;
  duration: number;
  status: "ok" | "error";
  tags: Record<string, string>;
}

/**
 * Service map node
 */
export interface ServiceMapNode {
  id: string;
  name: string;
  type: string;
  requestRate?: number;
  errorRate?: number;
  avgDuration?: number;
}

/**
 * Service map edge
 */
export interface ServiceMapEdge {
  source: string;
  target: string;
  requestRate?: number;
  errorRate?: number;
  avgDuration?: number;
}

/**
 * Service map data
 */
export interface ServiceMapData {
  nodes: ServiceMapNode[];
  edges: ServiceMapEdge[];
}

/**
 * Widget data result
 */
export type WidgetDataResult =
  | { type: "timeseries"; data: TimeSeriesData[] }
  | { type: "stat"; data: StatData }
  | { type: "gauge"; data: StatData }
  | { type: "table"; data: TableData }
  | { type: "pie"; data: ChartData }
  | { type: "bar"; data: ChartData }
  | { type: "heatmap"; data: HeatmapData }
  | { type: "logs"; data: LogEntry[] }
  | { type: "traces"; data: TraceSpan[] }
  | { type: "text"; data: { content: string } }
  | { type: "alert_list"; data: { alerts: unknown[] } }
  | { type: "service_map"; data: ServiceMapData };

/**
 * Widget query parameters
 */
export interface WidgetQueryParams {
  widget: WidgetConfigProps;
  timeRange: { from: string; to: string };
  variables: Record<string, string>;
}

@Injectable()
export class WidgetDataService {
  private readonly logger = new Logger(WidgetDataService.name);
  private readonly cache = getModuleCache("dashboard");

  constructor(
    private readonly clickhouseService: ClickHouseService,
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly alertInstanceRepository: IAlertInstanceRepository,
  ) {}

  /**
   * Execute widget queries and transform data based on widget type.
   * Wraps the underlying dispatch with an L1 in-memory cache keyed by
   * widget identity, organization scope, time range, and variables.
   */
  async getWidgetData(params: WidgetQueryParams): Promise<WidgetDataResult> {
    const { widget, timeRange, variables } = params;
    const cacheKey = MetricsCache.buildKey({
      widgetId: widget.id,
      widgetType: widget.type,
      organizationId: variables["organization_id"],
      from: timeRange.from,
      to: timeRange.to,
      variables,
    });

    const cached = this.cache.get<WidgetDataResult>(cacheKey);
    if (cached !== undefined) {
      return cached;
    }

    const result = await this.executeWidgetData(params);
    this.cache.set(cacheKey, result);
    return result;
  }

  private async executeWidgetData(params: WidgetQueryParams): Promise<WidgetDataResult> {
    const { widget } = params;

    switch (widget.type) {
      case WidgetType.TIMESERIES:
        return this.getTimeSeriesData(params);
      case WidgetType.STAT:
        return this.getStatData(params);
      case WidgetType.GAUGE:
        return this.getGaugeData(params);
      case WidgetType.TABLE:
        return this.getTableData(params);
      case WidgetType.PIE:
        return this.getPieData(params);
      case WidgetType.BAR:
        return this.getBarData(params);
      case WidgetType.HEATMAP:
        return this.getHeatmapData(params);
      case WidgetType.LOGS:
        return this.getLogsData(params);
      case WidgetType.TRACES:
        return this.getTracesData(params);
      case WidgetType.TEXT:
        return this.getTextData(params);
      case WidgetType.ALERT_LIST:
        return this.getAlertListData(params);
      case WidgetType.SERVICE_MAP:
        return this.getServiceMapData(params);
      default:
        throw new Error(`Unsupported widget type: ${widget.type}`);
    }
  }

  private async getTimeSeriesData(
    params: WidgetQueryParams,
  ): Promise<{ type: "timeseries"; data: TimeSeriesData[] }> {
    const { widget, timeRange, variables } = params;
    const queries = widget.queries || [];

    const data: TimeSeriesData[] = [];

    for (const query of queries) {
      try {
        // Query ClickHouse metrics
        const metrics = await this.clickhouseService.queryMetrics({
          startTime: new Date(timeRange.from),
          endTime: new Date(timeRange.to),
          metric_name: query.expr || query.query,
          organization_id: variables["organization_id"],
          limit: TELEMETRYFLOW_HARD_LIMIT,
        });

        // Group by unique metric/label combinations
        const seriesMap = new Map<string, TimeSeriesData>();

        for (const metric of metrics) {
          const labels = metric.labels || {};
          const seriesKey = JSON.stringify(labels);

          if (!seriesMap.has(seriesKey)) {
            seriesMap.set(seriesKey, {
              metric: query.legendFormat || query.refId || metric.metric_name,
              labels,
              values: [],
            });
          }

          seriesMap.get(seriesKey)!.values.push({
            timestamp: new Date(metric.timestamp).getTime(),
            value: metric.value,
          });
        }

        data.push(...Array.from(seriesMap.values()));
      } catch (error) {
        this.logger.error(`Failed to query timeseries for ${query.refId}: ${error instanceof Error ? error.message : String(error)}`);
        // Return empty series on error
        data.push({
          metric: query.legendFormat || query.refId,
          labels: {},
          values: [],
        });
      }
    }

    return { type: "timeseries", data };
  }

  private async getStatData(
    params: WidgetQueryParams,
  ): Promise<{ type: "stat"; data: StatData }> {
    const { widget, timeRange, variables } = params;
    const query = widget.queries?.[0];

    if (!query) {
      return {
        type: "stat",
        data: { value: 0, unit: widget.visualization?.unit },
      };
    }

    try {
      // Get current value
      const metrics = await this.clickhouseService.queryMetrics({
        startTime: new Date(timeRange.from),
        endTime: new Date(timeRange.to),
        metric_name: query.expr || query.query,
        organization_id: variables["organization_id"],
        limit: 1,
      });

      const currentValue =
        metrics.length > 0 ? metrics[metrics.length - 1].value : 0;

      // Calculate trend if reducer is set
      let previousValue: number | undefined;
      let trend: "up" | "down" | "stable" | undefined;
      let trendPercent: number | undefined;

      if (widget.options?.showTrend) {
        // Query previous period
        const duration =
          new Date(timeRange.to).getTime() - new Date(timeRange.from).getTime();
        const prevMetrics = await this.clickhouseService.queryMetrics({
          startTime: new Date(new Date(timeRange.from).getTime() - duration),
          endTime: new Date(timeRange.from),
          metric_name: query.expr || query.query,
          organization_id: variables["organization_id"],
          limit: 1,
        });

        previousValue =
          prevMetrics.length > 0
            ? prevMetrics[prevMetrics.length - 1].value
            : 0;
        const trendData = this.calculateTrend(currentValue, previousValue);
        trend = trendData.trend;
        trendPercent = trendData.percent;
      }

      return {
        type: "stat",
        data: {
          value: currentValue,
          previousValue,
          unit: widget.visualization?.unit,
          trend,
          trendPercent,
        },
      };
    } catch (error) {
      this.logger.error(`Failed to query stat data: ${error instanceof Error ? error.message : String(error)}`);
      return {
        type: "stat",
        data: { value: 0, unit: widget.visualization?.unit },
      };
    }
  }

  private async getGaugeData(
    params: WidgetQueryParams,
  ): Promise<{ type: "gauge"; data: StatData }> {
    // Gauge data is similar to stat data
    const statResult = await this.getStatData(params);
    return {
      type: "gauge",
      data: statResult.data,
    };
  }

  private async getTableData(
    params: WidgetQueryParams,
  ): Promise<{ type: "table"; data: TableData }> {
    const { widget, timeRange, variables } = params;
    const query = widget.queries?.[0];

    if (!query) {
      return { type: "table", data: { columns: [], rows: [] } };
    }

    try {
      const metrics = await this.clickhouseService.queryMetrics({
        startTime: new Date(timeRange.from),
        endTime: new Date(timeRange.to),
        metric_name: query.expr || query.query,
        organization_id: variables["organization_id"],
        limit: 100,
      });

      if (metrics.length === 0) {
        return { type: "table", data: { columns: [], rows: [] } };
      }

      // Build columns from first metric
      const columns = [
        { key: "timestamp", label: "Timestamp", type: "datetime" },
        { key: "value", label: "Value", type: "number" },
        { key: "metric_name", label: "Metric", type: "string" },
      ];

      // Add label columns
      const labelKeys = new Set<string>();
      metrics.forEach((m) => {
        if (m.labels) {
          Object.keys(m.labels).forEach((k) => labelKeys.add(k));
        }
      });
      labelKeys.forEach((key) => {
        columns.push({ key, label: key, type: "string" });
      });

      const rows = metrics.map((m) => ({
        timestamp: new Date(m.timestamp).toISOString(),
        value: m.value,
        metric_name: m.metric_name,
        ...m.labels,
      }));

      return { type: "table", data: { columns, rows } };
    } catch (error) {
      this.logger.error(`Failed to query table data: ${error instanceof Error ? error.message : String(error)}`);
      return { type: "table", data: { columns: [], rows: [] } };
    }
  }

  private async getPieData(
    params: WidgetQueryParams,
  ): Promise<{ type: "pie"; data: ChartData }> {
    const { widget, timeRange, variables } = params;
    const query = widget.queries?.[0];

    if (!query) {
      return {
        type: "pie",
        data: { labels: [], datasets: [{ label: "", data: [] }] },
      };
    }

    try {
      const metrics = await this.clickhouseService.queryMetrics({
        startTime: new Date(timeRange.from),
        endTime: new Date(timeRange.to),
        metric_name: query.expr || query.query,
        organization_id: variables["organization_id"],
        limit: 20,
      });

      // Aggregate by label value (e.g., by service name, status code, etc.)
      const groupByKey = (widget.options?.groupBy as string) || "metric_name";
      const aggregated = new Map<string, number>();

      metrics.forEach((m) => {
        const key = (m.labels?.[groupByKey] as string) || m.metric_name;
        aggregated.set(key, (aggregated.get(key) || 0) + m.value);
      });

      return {
        type: "pie",
        data: {
          labels: Array.from(aggregated.keys()),
          datasets: [
            {
              label: query.legendFormat || "Values",
              data: Array.from(aggregated.values()),
            },
          ],
        },
      };
    } catch (error) {
      this.logger.error(`Failed to query pie data: ${error instanceof Error ? error.message : String(error)}`);
      return {
        type: "pie",
        data: { labels: [], datasets: [{ label: "", data: [] }] },
      };
    }
  }

  private async getBarData(
    params: WidgetQueryParams,
  ): Promise<{ type: "bar"; data: ChartData }> {
    // Bar chart data is similar to pie, just different visualization
    const pieResult = await this.getPieData(params);
    return {
      type: "bar",
      data: pieResult.data,
    };
  }

  private async getHeatmapData(
    params: WidgetQueryParams,
  ): Promise<{ type: "heatmap"; data: HeatmapData }> {
    const { widget, timeRange, variables } = params;
    const query = widget.queries?.[0];

    if (!query) {
      return {
        type: "heatmap",
        data: { xLabels: [], yLabels: [], values: [] },
      };
    }

    try {
      const metrics = await this.clickhouseService.queryMetrics({
        startTime: new Date(timeRange.from),
        endTime: new Date(timeRange.to),
        metric_name: query.expr || query.query,
        organization_id: variables["organization_id"],
        limit: TELEMETRYFLOW_SOFT_LIMIT,
      });

      // Create time buckets (x-axis)
      const bucketCount = 24; // 24 time buckets
      const duration =
        new Date(timeRange.to).getTime() - new Date(timeRange.from).getTime();
      const bucketSize = duration / bucketCount;

      const xLabels: string[] = [];
      for (let i = 0; i < bucketCount; i++) {
        const time = new Date(
          new Date(timeRange.from).getTime() + i * bucketSize,
        );
        xLabels.push(time.toISOString().substring(11, 16)); // HH:MM format
      }

      // Get unique y-axis values (e.g., services, hosts)
      const yAxisKey = (widget.options?.yAxis as string) || "service_name";
      const yLabels = Array.from(
        new Set(
          metrics.map((m) => (m.labels?.[yAxisKey] as string) || "unknown"),
        ),
      );

      // Build value matrix
      const values: number[][] = Array(yLabels.length)
        .fill(0)
        .map(() => Array(bucketCount).fill(0));

      metrics.forEach((m) => {
        const time = new Date(m.timestamp).getTime();
        const bucket = Math.floor(
          (time - new Date(timeRange.from).getTime()) / bucketSize,
        );
        const yIndex = yLabels.indexOf(
          (m.labels?.[yAxisKey] as string) || "unknown",
        );

        if (bucket >= 0 && bucket < bucketCount && yIndex >= 0) {
          values[yIndex][bucket] = m.value;
        }
      });

      return {
        type: "heatmap",
        data: { xLabels, yLabels, values },
      };
    } catch (error) {
      this.logger.error(`Failed to query heatmap data: ${error instanceof Error ? error.message : String(error)}`);
      return {
        type: "heatmap",
        data: { xLabels: [], yLabels: [], values: [] },
      };
    }
  }

  private async getLogsData(
    params: WidgetQueryParams,
  ): Promise<{ type: "logs"; data: LogEntry[] }> {
    const { widget, timeRange, variables } = params;
    const query = widget.queries?.[0];

    try {
      // Query logs from ClickHouse
      const logs = await this.clickhouseService.queryLogs({
        startTime: new Date(timeRange.from),
        endTime: new Date(timeRange.to),
        organization_id: variables["organization_id"],
        severity: query?.filters?.severity as string,
        service_name: query?.filters?.service as string,
        limit: (widget.options?.maxLines as number) || 100,
      });

      const logEntries: LogEntry[] = logs.map((log) => ({
        timestamp: new Date(log.timestamp),
        level: log.severity_text || "INFO",
        message: log.body || "",
        labels: {
          service_name: log.service_name || "",
          ...(log.resource_attributes as Record<string, string>),
        },
        traceId: log.trace_id,
        spanId: log.span_id,
      }));

      return { type: "logs", data: logEntries };
    } catch (error) {
      this.logger.error(`Failed to query logs: ${error instanceof Error ? error.message : String(error)}`);
      return { type: "logs", data: [] };
    }
  }

  private async getTracesData(
    params: WidgetQueryParams,
  ): Promise<{ type: "traces"; data: TraceSpan[] }> {
    const { widget, timeRange, variables } = params;
    const query = widget.queries?.[0];

    try {
      // Query traces from ClickHouse
      const traces = await this.clickhouseService.queryTraces({
        startTime: new Date(timeRange.from),
        endTime: new Date(timeRange.to),
        organization_id: variables["organization_id"],
        service_name: query?.filters?.service as string,
        limit: (widget.options?.maxTraces as number) || 50,
      });

      const traceSpans: TraceSpan[] = traces.map((trace) => ({
        traceId: trace.trace_id,
        spanId: trace.span_id,
        parentSpanId: trace.parent_span_id,
        operationName: trace.span_name,
        serviceName: trace.service_name,
        startTime: new Date(trace.timestamp).getTime(),
        duration: trace.duration_ns / 1_000_000, // Convert ns to ms
        status: trace.status_code === "ERROR" ? "error" : "ok",
        tags: (trace.span_attributes as Record<string, string>) || {},
      }));

      return { type: "traces", data: traceSpans };
    } catch (error) {
      this.logger.error(`Failed to query traces: ${error instanceof Error ? error.message : String(error)}`);
      return { type: "traces", data: [] };
    }
  }

  private async getTextData(
    params: WidgetQueryParams,
  ): Promise<{ type: "text"; data: { content: string } }> {
    const content = (params.widget.options?.content as string) || "";
    return {
      type: "text",
      data: { content },
    };
  }

  private async getAlertListData(
    params: WidgetQueryParams,
  ): Promise<{ type: "alert_list"; data: { alerts: unknown[] } }> {
    const { widget, variables } = params;

    try {
      // Query active alerts from alert instance repository
      const { items: alerts } =
        await this.alertInstanceRepository.findByOrganization(
          variables["organization_id"],
          {
            status: widget.options?.showResolved
              ? undefined
              : AlertInstanceStatus.FIRING,
            severity: widget.options?.severity as string,
            page: 1,
            pageSize: (widget.options?.maxAlerts as number) || 20,
          },
        );

      const alertData = alerts.map((alert) => ({
        id: alert.id,
        ruleId: alert.getAlertRuleId(),
        status: alert.getStatus(),
        severity: alert.getSeverity(),
        labels: alert.getLabels(),
        annotations: alert.getAnnotations(),
        firedAt: alert.getFiredAt(),
        resolvedAt: alert.getResolvedAt(),
        value: alert.getValue(),
      }));

      return {
        type: "alert_list",
        data: { alerts: alertData },
      };
    } catch (error) {
      this.logger.error(`Failed to query alerts: ${error instanceof Error ? error.message : String(error)}`);
      return {
        type: "alert_list",
        data: { alerts: [] },
      };
    }
  }

  private async getServiceMapData(
    params: WidgetQueryParams,
  ): Promise<{ type: "service_map"; data: ServiceMapData }> {
    const { timeRange, variables } = params;

    try {
      // Query traces to build service map
      const traces = await this.clickhouseService.queryTraces({
        startTime: new Date(timeRange.from),
        endTime: new Date(timeRange.to),
        organization_id: variables["organization_id"],
        limit: TELEMETRYFLOW_HARD_LIMIT,
      });

      // Build service nodes
      const serviceStats = new Map<
        string,
        {
          requestCount: number;
          errorCount: number;
          totalDuration: number;
        }
      >();

      // Build service edges (dependencies)
      const edgeMap = new Map<
        string,
        {
          requestCount: number;
          errorCount: number;
          totalDuration: number;
        }
      >();

      // Process traces to extract relationships
      const traceMap = new Map<string, typeof traces>();
      traces.forEach((trace) => {
        if (!traceMap.has(trace.trace_id)) {
          traceMap.set(trace.trace_id, []);
        }
        traceMap.get(trace.trace_id)!.push(trace);
      });

      // Analyze each trace
      traceMap.forEach((spans) => {
        spans.forEach((span) => {
          const serviceName = span.service_name;

          // Update service stats
          if (!serviceStats.has(serviceName)) {
            serviceStats.set(serviceName, {
              requestCount: 0,
              errorCount: 0,
              totalDuration: 0,
            });
          }

          const stats = serviceStats.get(serviceName)!;
          stats.requestCount++;
          stats.totalDuration += span.duration_ns / 1_000_000; // Convert ns to ms
          if (span.status_code === "ERROR") {
            stats.errorCount++;
          }

          // Find parent span to create edge
          if (span.parent_span_id) {
            const parentSpan = spans.find(
              (s) => s.span_id === span.parent_span_id,
            );
            if (parentSpan && parentSpan.service_name !== serviceName) {
              const edgeKey = `${parentSpan.service_name}->${serviceName}`;
              if (!edgeMap.has(edgeKey)) {
                edgeMap.set(edgeKey, {
                  requestCount: 0,
                  errorCount: 0,
                  totalDuration: 0,
                });
              }

              const edgeStats = edgeMap.get(edgeKey)!;
              edgeStats.requestCount++;
              edgeStats.totalDuration += span.duration_ns / 1_000_000; // Convert ns to ms
              if (span.status_code === "ERROR") {
                edgeStats.errorCount++;
              }
            }
          }
        });
      });

      // Build nodes
      const nodes: ServiceMapNode[] = Array.from(serviceStats.entries()).map(
        ([name, stats]) => ({
          id: name,
          name,
          type: "service",
          requestRate: stats.requestCount,
          errorRate:
            stats.requestCount > 0
              ? (stats.errorCount / stats.requestCount) * 100
              : 0,
          avgDuration:
            stats.requestCount > 0
              ? stats.totalDuration / stats.requestCount
              : 0,
        }),
      );

      // Build edges
      const edges: ServiceMapEdge[] = Array.from(edgeMap.entries()).map(
        ([key, stats]) => {
          const [source, target] = key.split("->");
          return {
            source,
            target,
            requestRate: stats.requestCount,
            errorRate:
              stats.requestCount > 0
                ? (stats.errorCount / stats.requestCount) * 100
                : 0,
            avgDuration:
              stats.requestCount > 0
                ? stats.totalDuration / stats.requestCount
                : 0,
          };
        },
      );

      return {
        type: "service_map",
        data: { nodes, edges },
      };
    } catch (error) {
      this.logger.error(`Failed to generate service map: ${error instanceof Error ? error.message : String(error)}`);
      return {
        type: "service_map",
        data: { nodes: [], edges: [] },
      };
    }
  }

  /**
   * Apply thresholds to a value
   */
  applyThresholds(
    value: number,
    thresholds?: { value: number; color: string; label?: string }[],
  ): { color: string; label?: string } | null {
    if (!thresholds || thresholds.length === 0) {
      return null;
    }

    // Sort thresholds by value descending
    const sorted = [...thresholds].sort((a, b) => b.value - a.value);

    for (const threshold of sorted) {
      if (value >= threshold.value) {
        return { color: threshold.color, label: threshold.label };
      }
    }

    return null;
  }

  /**
   * Calculate trend from previous value
   */
  calculateTrend(
    currentValue: number,
    previousValue: number,
  ): { trend: "up" | "down" | "stable"; percent: number } {
    if (previousValue === 0) {
      return { trend: "stable", percent: 0 };
    }

    const percent = ((currentValue - previousValue) / previousValue) * 100;

    if (Math.abs(percent) < 0.1) {
      return { trend: "stable", percent: 0 };
    }

    return {
      trend: percent > 0 ? "up" : "down",
      percent: Math.abs(percent),
    };
  }

  /**
   * Format value with unit
   */
  formatValue(value: number, unit?: string, decimals?: number): string {
    const formatted =
      decimals !== undefined ? value.toFixed(decimals) : value.toString();

    if (!unit) {
      return formatted;
    }

    // Handle common unit formats
    switch (unit) {
      case "percent":
        return `${formatted}%`;
      case "bytes":
        return this.formatBytes(value);
      case "duration":
        return this.formatDuration(value);
      case "requests":
        return `${formatted} req/s`;
      default:
        return `${formatted} ${unit}`;
    }
  }

  private formatBytes(bytes: number): string {
    const units = ["B", "KB", "MB", "GB", "TB", "PB"];
    let unitIndex = 0;
    let value = bytes;

    while (value >= 1024 && unitIndex < units.length - 1) {
      value /= 1024;
      unitIndex++;
    }

    return `${value.toFixed(2)} ${units[unitIndex]}`;
  }

  private formatDuration(ms: number): string {
    if (ms < 1000) {
      return `${ms.toFixed(0)}ms`;
    }
    if (ms < 60000) {
      return `${(ms / 1000).toFixed(2)}s`;
    }
    if (ms < 3600000) {
      return `${(ms / 60000).toFixed(2)}m`;
    }
    return `${(ms / 3600000).toFixed(2)}h`;
  }
}

/**
 * Exemplars API client
 */

import { collectorClient } from "./collector";
import { COLLECTOR_ENDPOINTS } from "@/config/collector";
import { config } from "@/config";
import { generateExemplars } from "@/services/mockDataGenerator";
import type {
  Exemplar,
  ExemplarQuery,
  ExemplarQueryResult,
  ExemplarCorrelation,
  MetricExemplarSeries,
} from "@/types";

export const exemplarsApi = {
  /**
   * Query exemplars
   */
  async query(params: ExemplarQuery): Promise<ExemplarQueryResult> {
    // Use mock data if enabled
    if (config.useMock) {
      const mockData = generateExemplars(
        params.start,
        params.end,
        params.limit || 50,
      );
      // Filter by metric name if provided
      const filtered = params.metricName
        ? mockData.filter((e) => e.metricName === params.metricName)
        : mockData;
      return {
        status: "success",
        data: filtered,
      };
    }

    const response = await collectorClient.post<any[]>(
      COLLECTOR_ENDPOINTS.EXEMPLARS_QUERY,
      params,
    );
    // Normalize raw ClickHouse rows → Exemplar shape. The backend has no `id`
    // column and returns `value`/`timestamp` as strings; without this the table
    // shows blank rows (undefined row-key) and `value.toFixed()` throws on the
    // string value, dropping the row entirely ("missing data").
    const data: Exemplar[] = (response.data ?? []).map((row: any, i: number) => {
      const tsRaw = row.timestamp;
      const timestamp =
        typeof tsRaw === "string"
          ? new Date(
              tsRaw.replace(" ", "T") +
                (tsRaw.includes("Z") || tsRaw.includes("+") ? "" : "Z"),
            ).getTime()
          : Number(tsRaw) || 0;
      const traceId = row.traceId ?? row.trace_id ?? "";
      const spanId = row.spanId ?? row.span_id ?? "";
      return {
        id: row.id ?? `${traceId}-${spanId}-${timestamp}-${i}`,
        timestamp,
        value: Number(row.value) || 0,
        traceId,
        spanId,
        labels: row.labels ?? row.filteredLabels ?? {},
        metricName: row.metricName ?? row.metric_name ?? "",
        serviceName: row.serviceName ?? row.service_name ?? undefined,
      };
    });
    return {
      status: response.status,
      data,
      error: response.error,
    };
  },

  /**
   * Get exemplars for a metric
   */
  async getByMetric(
    metricName: string,
    start: number,
    end: number,
  ): Promise<Exemplar[]> {
    const result = await this.query({
      metricName,
      start,
      end,
    });
    return result.data;
  },

  /**
   * Get exemplars by trace ID
   */
  async getByTraceId(traceId: string): Promise<Exemplar[]> {
    const now = Date.now();
    const result = await this.query({
      traceId,
      start: now - 86400000, // Last 24 hours
      end: now,
    });
    return result.data;
  },

  /**
   * Get exemplar with correlation data
   */
  async getWithCorrelation(
    exemplarId: string,
  ): Promise<ExemplarCorrelation | null> {
    // Use mock data if enabled
    if (config.useMock) {
      // Generate deterministic but varied data based on exemplarId hash
      const hash = exemplarId
        .split("")
        .reduce((acc, char) => acc + char.charCodeAt(0), 0);
      const logCount = 3 + (hash % 25); // 3-27 logs
      const errorCount = hash % 5; // 0-4 errors
      const duration = 100 + (hash % 900); // 100-999ms

      return {
        exemplar: {
          id: exemplarId,
          timestamp: Date.now() - 60000,
          metricName: "http_request_duration_seconds",
          value: 0.45,
          traceId: "abc123def456",
          spanId: "span123",
          labels: { service: "api-gateway", method: "GET" },
        },
        trace: {
          traceId: "abc123def456",
          rootService: "api-gateway",
          duration,
        },
        logs: {
          count: logCount,
          errorCount,
        },
      };
    }

    const response = await collectorClient.get<ExemplarCorrelation>(
      `${COLLECTOR_ENDPOINTS.EXEMPLARS}/${exemplarId}/correlation`,
    );
    return response.data;
  },

  /**
   * Get exemplars grouped by metric
   */
  async getGroupedByMetric(
    start: number,
    end: number,
  ): Promise<MetricExemplarSeries[]> {
    // Use mock data if enabled
    if (config.useMock) {
      const exemplars = generateExemplars(start, end, 100);
      const grouped: Record<string, MetricExemplarSeries> = {};

      exemplars.forEach((e) => {
        if (!grouped[e.metricName]) {
          grouped[e.metricName] = {
            metricName: e.metricName,
            labels: e.labels,
            exemplars: [],
          };
        }
        grouped[e.metricName].exemplars.push(e);
      });

      return Object.values(grouped);
    }

    const response = await collectorClient.get<MetricExemplarSeries[]>(
      `${COLLECTOR_ENDPOINTS.EXEMPLARS}/grouped`,
      { params: { start, end } },
    );
    return response.data;
  },

  /**
   * Get exemplar graph series data (MV-backed)
   */
  async getGraphSeries(params: {
    start: number;
    end: number;
    step?: number;
    metricName?: string;
    serviceName?: string;
    groupBy?: string;
    aggregation?: string;
  }): Promise<{ series: Array<{ name: string; data: Array<[number, number]> }>; value: number | null }> {
    if (config.useMock) {
      return { series: [], value: null };
    }

    const qs = new URLSearchParams();
    qs.append("from", String(params.start));
    qs.append("to", String(params.end));
    if (params.step) qs.append("step", String(params.step));
    if (params.metricName) qs.append("metricName", params.metricName);
    if (params.serviceName) qs.append("serviceName", params.serviceName);
    if (params.groupBy) qs.append("groupBy", params.groupBy);
    if (params.aggregation) qs.append("aggregation", params.aggregation);

    const response = await collectorClient.get<any>(
      `${COLLECTOR_ENDPOINTS.EXEMPLARS_GRAPH}?${qs.toString()}`,
    );
    const payload = response.data;
    return payload?.data || { series: [], value: null };
  },

  /**
   * Get exemplar stats (MV-backed)
   */
  async getStats(params: {
    start: number;
    end: number;
  }): Promise<{ totalCount: number; distinctMetrics: number; distinctServices: number }> {
    if (config.useMock) {
      return { totalCount: 42, distinctMetrics: 5, distinctServices: 3 };
    }

    const qs = new URLSearchParams();
    qs.append("from", String(params.start));
    qs.append("to", String(params.end));

    const response = await collectorClient.get<any>(
      `${COLLECTOR_ENDPOINTS.EXEMPLARS_STATS}?${qs.toString()}`,
    );
    const payload = response.data;
    return payload?.data || { totalCount: 0, distinctMetrics: 0, distinctServices: 0 };
  },

  /**
   * Get recent exemplars
   */
  async getRecent(limit: number = 50): Promise<Exemplar[]> {
    const now = Date.now();
    const result = await this.query({
      start: now - 3600000, // Last hour
      end: now,
      limit,
    });
    return result.data;
  },
};

export default exemplarsApi;

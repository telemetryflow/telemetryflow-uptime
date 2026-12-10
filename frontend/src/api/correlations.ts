/**
 * Correlations API client
 */

import { collectorClient } from "./collector";
import { COLLECTOR_ENDPOINTS } from "@/config/collector";
import { config } from "@/config";
import {
  generateCorrelatedTraces,
  generateCorrelationStats,
} from "@/mocks/correlations";
import type { TraceSummary } from "@/types";

export interface CorrelationStatsResponse {
  totalSignals: number;
  correlatedTraces: number;
  errorCorrelations: number;
  avgResponseTime: number;
}

export const correlationsApi = {
  /**
   * Get correlated traces timeline
   * Backend: GET /telemetry/correlations/timeline → GetTraceSummariesQuery
   */
  async getTimeline(
    start: number,
    end: number,
    serviceName?: string,
    limit: number = 20,
  ): Promise<TraceSummary[]> {
    if (config.useMock) {
      const traces = generateCorrelatedTraces();
      return traces.map((t) => ({
        traceId: t.traceId,
        rootService: t.service,
        rootOperation: t.operation,
        startTime: t.timestamp,
        duration: t.duration,
        spanCount: 0,
        errorCount: t.errorCount,
        services: [t.service],
        hasLogs: t.logCount > 0,
      }));
    }

    const params = new URLSearchParams();
    params.append("from", String(start));
    params.append("to", String(end));
    if (serviceName) params.append("serviceName", serviceName);
    params.append("limit", String(limit));

    const response = await collectorClient.get<any>(
      `${COLLECTOR_ENDPOINTS.CORRELATIONS_TIMELINE}?${params.toString()}`,
    );
    const payload = response.data;
    const rawData = payload?.data || payload || [];

    return (Array.isArray(rawData) ? rawData : []).map((row: any) => ({
      traceId: row.traceId || "",
      rootService: row.rootServiceName || row.rootService || "unknown",
      rootOperation: row.rootSpanName || row.rootOperation || "unknown",
      startTime:
        typeof row.startTime === "string"
          ? new Date(
              row.startTime.replace(" ", "T") +
                (row.startTime.includes("Z") || row.startTime.includes("+")
                  ? ""
                  : "Z"),
            ).getTime()
          : Number(row.startTime) || 0,
      duration: Number(row.durationMs) || Number(row.duration) || 0,
      spanCount: Number(row.spanCount) || 0,
      errorCount: Number(row.errorCount) || 0,
      services: Array.isArray(row.services) ? row.services : [],
      hasLogs: Boolean(row.hasLogs),
    }));
  },

  /**
   * Aggregate correlation stats from existing stats endpoints.
   * Fetches traces/stats + logs/stats in parallel, then computes composite correlation numbers.
   */
  async getStats(
    start: number,
    end: number,
  ): Promise<CorrelationStatsResponse> {
    if (config.useMock) {
      return generateCorrelationStats(
        21,
        100,
        50,
        ["t1", "t2", "t3"],
        ["l1", "l2"],
      );
    }

    const defaults: CorrelationStatsResponse = {
      totalSignals: 0,
      correlatedTraces: 0,
      errorCorrelations: 0,
      avgResponseTime: 0,
    };

    try {
      const qs = `?from=${start}&to=${end}`;
      const [tracesRes, logsRes] = await Promise.allSettled([
        collectorClient.get<any>(`${COLLECTOR_ENDPOINTS.TRACES_STATS}${qs}`),
        collectorClient.get<any>(`${COLLECTOR_ENDPOINTS.LOGS_STATS}${qs}`),
      ]);

      const traces =
        tracesRes.status === "fulfilled"
          ? tracesRes.value.data?.data || tracesRes.value.data || {}
          : {};
      const logs =
        logsRes.status === "fulfilled"
          ? logsRes.value.data?.data || logsRes.value.data || {}
          : {};

      const totalTraces = Number(traces.totalTraces) || 0;
      const totalLogs = Number(logs.totalLogs) || 0;
      const traceErrors = Number(traces.errorCount) || 0;
      const logErrors = Number(logs.errorCount) || 0;

      return {
        totalSignals: totalTraces + totalLogs,
        correlatedTraces: totalTraces,
        errorCorrelations: traceErrors + logErrors,
        avgResponseTime: Math.round(Number(traces.avgDurationMs) || 0),
      };
    } catch {
      return defaults;
    }
  },
};

export default correlationsApi;

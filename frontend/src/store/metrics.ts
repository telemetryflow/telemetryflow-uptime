/**
 * Metrics store
 */

import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { metricsApi } from "@/api";
import type { MetricStatsResponse } from "@/api/metrics";
import type {
  Metric,
  MetricSeries,
  MetricMetadata,
  MetricCatalogEntry,
  MetricQuery,
} from "@/types";

const MAX_STREAMING_METRICS = 1000;

export const useMetricsStore = defineStore("metrics", () => {
  // State
  const metricNames = ref<string[]>([]);
  const metadata = ref<MetricMetadata[]>([]);
  const catalog = ref<MetricCatalogEntry[]>([]);
  const currentQuery = ref<string>("");
  const querySeries = ref<MetricSeries[]>([]);
  const streamingMetrics = ref<Metric[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const labels = ref<Record<string, string[]>>({});
  const selectedLabels = ref<Record<string, string>>({});
  const stats = ref<MetricStatsResponse>({
    totalMetrics: 0,
    totalDataPoints: 0,
    activeSeries: 0,
    avgRatePerMin: 0,
    prevDataPoints: undefined,
    prevActiveSeries: undefined,
    prevAvgRatePerMin: undefined,
  });

  // Getters
  const hasData = computed(() => querySeries.value.length > 0);

  const filteredMetricNames = computed(() => {
    if (!currentQuery.value) return metricNames.value;
    const query = currentQuery.value.toLowerCase();
    return metricNames.value.filter((name) =>
      name.toLowerCase().includes(query),
    );
  });

  const recentMetrics = computed(() => {
    return streamingMetrics.value.slice(0, 50);
  });

  // Actions
  async function fetchMetricNames() {
    try {
      loading.value = true;
      error.value = null;
      metricNames.value = await metricsApi.getMetricNames();
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch metric names";
    } finally {
      loading.value = false;
    }
  }

  async function fetchMetadata(metricName?: string) {
    try {
      loading.value = true;
      error.value = null;
      metadata.value = await metricsApi.getMetadata(metricName);
    } catch (e) {
      error.value = e instanceof Error ? e.message : "Failed to fetch metadata";
    } finally {
      loading.value = false;
    }
  }

  async function fetchCatalog(from?: number, to?: number) {
    try {
      catalog.value = await metricsApi.getCatalog(from, to);
    } catch (e) {
      // Non-fatal: the table still renders name/type/category/unit without
      // cardinality/last if the catalog aggregation is unavailable.
      console.error("Failed to fetch metrics catalog:", e);
    }
  }

  async function fetchLabels(metricName?: string) {
    try {
      const result = await metricsApi.getLabels(metricName);
      labels.value = result.values;
    } catch (e) {
      console.error("Failed to fetch labels:", e);
    }
  }

  async function executeQuery(params: MetricQuery) {
    try {
      loading.value = true;
      error.value = null;
      currentQuery.value = params.query;
      const result = await metricsApi.query(params);

      if (result.status === "error") {
        error.value = result.error || "Query failed";
        querySeries.value = [];
      } else {
        querySeries.value = result.data;
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : "Query execution failed";
      querySeries.value = [];
    } finally {
      loading.value = false;
    }
  }

  async function fetchRangeData(
    query: string,
    start: number,
    end: number,
    step?: number,
  ) {
    try {
      loading.value = true;
      error.value = null;
      currentQuery.value = query;
      querySeries.value = await metricsApi.getRange(query, start, end, step);
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch range data";
      querySeries.value = [];
    } finally {
      loading.value = false;
    }
  }

  async function fetchInstantData(query: string) {
    try {
      loading.value = true;
      error.value = null;
      querySeries.value = await metricsApi.getInstant(query);
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch instant data";
      querySeries.value = [];
    } finally {
      loading.value = false;
    }
  }

  async function fetchStats(start?: number, end?: number) {
    try {
      stats.value = await metricsApi.getStats(start, end);
    } catch (e) {
      console.error("Failed to fetch metrics stats:", e);
    }
  }

  function addStreamingMetric(metric: Metric) {
    streamingMetrics.value.unshift(metric);
    if (streamingMetrics.value.length > MAX_STREAMING_METRICS) {
      streamingMetrics.value.pop();
    }
  }

  function setSelectedLabels(newLabels: Record<string, string>) {
    selectedLabels.value = newLabels;
  }

  function clearQuery() {
    currentQuery.value = "";
    querySeries.value = [];
    error.value = null;
  }

  function clearStreamingMetrics() {
    streamingMetrics.value = [];
  }

  return {
    // State
    metricNames,
    metadata,
    catalog,
    currentQuery,
    querySeries,
    streamingMetrics,
    loading,
    error,
    labels,
    selectedLabels,
    stats,
    // Getters
    hasData,
    filteredMetricNames,
    recentMetrics,
    // Actions
    fetchMetricNames,
    fetchMetadata,
    fetchCatalog,
    fetchLabels,
    fetchStats,
    executeQuery,
    fetchRangeData,
    fetchInstantData,
    addStreamingMetric,
    setSelectedLabels,
    clearQuery,
    clearStreamingMetrics,
  };
});

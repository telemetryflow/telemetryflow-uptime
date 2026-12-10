/**
 * Traces store
 */

import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { tracesApi } from "@/api";
import type {
  Trace,
  TraceSummary,
  Span,
  TraceQuery,
  ServiceOperation,
  ServiceDependency,
  TraceHeatmapData,
  TraceLatencyStats,
  TraceErrorCause,
  TraceAttributeComparison,
  FlameGraphNode,
  TraceScatterPoint,
  ServiceWithCount,
  MonitorMetrics,
  OperationMetrics,
  TraceFilterState,
  SpanKind,
} from "@/types";

const MAX_STREAMING_SPANS = 1000;

export const useTracesStore = defineStore("traces", () => {
  // State
  const traces = ref<TraceSummary[]>([]);
  const selectedTrace = ref<Trace | null>(null);
  const selectedSpan = ref<Span | null>(null);
  const streamingSpans = ref<Span[]>([]);
  const services = ref<string[]>([]);
  const operations = ref<ServiceOperation[]>([]);
  const dependencies = ref<ServiceDependency[]>([]);
  const heatmapData = ref<TraceHeatmapData[]>([]);
  const latencyStats = ref<TraceLatencyStats[]>([]);
  const errorCauses = ref<TraceErrorCause[]>([]);
  const flameGraphData = ref<FlameGraphNode[]>([]);
  const attributeComparisons = ref<TraceAttributeComparison[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const total = ref(0);

  // Jaeger-like features state
  const scatterData = ref<TraceScatterPoint[]>([]);
  const servicesWithCount = ref<ServiceWithCount[]>([]);
  const monitorMetrics = ref<MonitorMetrics[]>([]);
  const operationMetrics = ref<OperationMetrics[]>([]);
  const monitorService = ref<string | null>(null);
  const monitorSpanKind = ref<SpanKind | null>(null);

  // Filter state for sidebar
  const filterState = ref<TraceFilterState>({
    service: null,
    operation: null,
    tags: {},
    lookback: "1h",
    minDuration: null,
    maxDuration: null,
    limit: 20,
  });

  // Filter sidebar collapsed state
  const filterSidebarCollapsed = ref(false);

  // Filters (legacy - kept for compatibility)
  const selectedService = ref<string>("");
  const selectedOperation = ref<string>("");
  const minDuration = ref<number | null>(null);
  const maxDuration = ref<number | null>(null);

  // Getters
  const hasTraces = computed(() => traces.value.length > 0);

  const filteredTraces = computed(() => {
    let filtered = traces.value;

    // Use filterState values (from sidebar) with fallback to legacy values
    const serviceFilter = filterState.value.service || selectedService.value;
    const operationFilter =
      filterState.value.operation || selectedOperation.value;
    const minDurationFilter =
      filterState.value.minDuration ?? minDuration.value;
    const maxDurationFilter =
      filterState.value.maxDuration ?? maxDuration.value;

    if (serviceFilter) {
      filtered = filtered.filter(
        (t) =>
          t.rootService === serviceFilter || t.services.includes(serviceFilter),
      );
    }

    if (operationFilter) {
      filtered = filtered.filter((t) => t.rootOperation === operationFilter);
    }

    if (minDurationFilter !== null) {
      filtered = filtered.filter((t) => t.duration >= minDurationFilter!);
    }

    if (maxDurationFilter !== null) {
      filtered = filtered.filter((t) => t.duration <= maxDurationFilter!);
    }

    return filtered;
  });

  const traceSpans = computed(() => {
    if (!selectedTrace.value) return [];
    return selectedTrace.value.spans.sort((a, b) => a.startTime - b.startTime);
  });

  const traceServices = computed(() => {
    if (!selectedTrace.value) return [];
    return [...new Set(selectedTrace.value.spans.map((s) => s.serviceName))];
  });

  const serviceOperations = computed(() => {
    const serviceFilter = filterState.value.service || selectedService.value;
    if (!serviceFilter) return [];
    // Get unique operations from traces that match the selected service
    const serviceTraces = traces.value.filter(
      (t) => t.rootService === serviceFilter,
    );
    const uniqueOperations = [
      ...new Set(serviceTraces.map((t) => t.rootOperation)),
    ];
    return uniqueOperations.map((op) => ({
      service: serviceFilter,
      operation: op,
    }));
  });

  const errorTraceCount = computed(
    () => traces.value.filter((t) => t.errorCount > 0).length,
  );

  // Actions
  async function fetchTraces(params: TraceQuery) {
    try {
      loading.value = true;
      error.value = null;
      // Use querySummaries which returns grouped trace summaries from ClickHouse
      const result = await tracesApi.querySummaries(params);

      if (result.status === "error") {
        error.value = "Failed to fetch traces";
      } else {
        traces.value = result.data;
        total.value = result.total;
      }
    } catch (e) {
      error.value = e instanceof Error ? e.message : "Failed to fetch traces";
    } finally {
      loading.value = false;
    }
  }

  async function fetchTraceById(traceId: string) {
    try {
      loading.value = true;
      error.value = null;
      selectedTrace.value = await tracesApi.getById(traceId);
    } catch (e) {
      error.value = e instanceof Error ? e.message : "Failed to fetch trace";
      selectedTrace.value = null;
    } finally {
      loading.value = false;
    }
  }

  async function fetchRecentTraces(limit: number = 20) {
    try {
      loading.value = true;
      error.value = null;
      traces.value = await tracesApi.getRecent(limit);
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch recent traces";
    } finally {
      loading.value = false;
    }
  }

  async function fetchServices() {
    try {
      services.value = await tracesApi.getServices();
    } catch (e) {
      console.error("Failed to fetch services:", e);
    }
  }

  async function fetchOperations(service: string) {
    try {
      operations.value = await tracesApi.getOperations(service);
    } catch (e) {
      console.error("Failed to fetch operations:", e);
    }
  }

  async function fetchDependencies(start: number, end: number) {
    try {
      dependencies.value = await tracesApi.getDependencies(start, end);
    } catch (e) {
      console.error("Failed to fetch dependencies:", e);
    }
  }

  async function fetchHeatmap(_start: number, _end: number) {
    // Backend endpoint /traces/heatmap does not exist yet.
    // Heatmap data is derived client-side in deriveChartsFromTraces().
    heatmapData.value = [];
  }

  async function fetchLatencyStats(start: number, end: number) {
    try {
      latencyStats.value = await tracesApi.getLatencyStats(start, end);
    } catch (e) {
      console.error("Failed to fetch latency stats:", e);
    }
  }

  async function fetchErrorCauses(start: number, end: number) {
    try {
      errorCauses.value = await tracesApi.getErrorCauses(start, end);
    } catch (e) {
      console.error("Failed to fetch error causes:", e);
    }
  }

  async function fetchFlameGraphData(start: number, end: number) {
    try {
      flameGraphData.value = await tracesApi.getFlameGraphData(start, end);
    } catch (e) {
      console.error("Failed to fetch flame graph data:", e);
    }
  }

  async function fetchAttributeComparisons(start: number, end: number) {
    try {
      attributeComparisons.value = await tracesApi.getAttributeComparisons(
        start,
        end,
      );
    } catch (e) {
      console.error("Failed to fetch attribute comparisons:", e);
    }
  }

  async function searchTraces(
    service?: string,
    operation?: string,
    start?: number,
    end?: number,
    limit: number = 20,
  ) {
    try {
      loading.value = true;
      error.value = null;
      traces.value = await tracesApi.search(
        service,
        operation,
        start,
        end,
        limit,
      );
    } catch (e) {
      error.value = e instanceof Error ? e.message : "Search failed";
    } finally {
      loading.value = false;
    }
  }

  function addStreamingSpan(span: Span) {
    streamingSpans.value.unshift(span);
    if (streamingSpans.value.length > MAX_STREAMING_SPANS) {
      streamingSpans.value.pop();
    }
  }

  function selectTrace(trace: TraceSummary | null) {
    if (trace) {
      fetchTraceById(trace.traceId);
    } else {
      selectedTrace.value = null;
    }
  }

  function selectSpan(span: Span | null) {
    selectedSpan.value = span;
  }

  function setServiceFilter(service: string) {
    selectedService.value = service;
    if (service) {
      fetchOperations(service);
    } else {
      operations.value = [];
    }
  }

  function setOperationFilter(operation: string) {
    selectedOperation.value = operation;
  }

  function setDurationFilter(min: number | null, max: number | null) {
    minDuration.value = min;
    maxDuration.value = max;
  }

  function clearFilters() {
    selectedService.value = "";
    selectedOperation.value = "";
    minDuration.value = null;
    maxDuration.value = null;
  }

  function clearSelection() {
    selectedTrace.value = null;
    selectedSpan.value = null;
  }

  function clearTraces() {
    traces.value = [];
    streamingSpans.value = [];
    total.value = 0;
    error.value = null;
  }

  // Jaeger-like feature actions
  async function fetchScatterData(_start: number, _end: number) {
    // Backend endpoint /traces/scatter does not exist yet.
    // Scatter data is derived client-side in deriveChartsFromTraces().
    scatterData.value = [];
  }

  /**
   * Derive servicesWithCount from already-fetched trace summaries.
   * Backend endpoint /traces/services-count does not exist yet.
   */
  function deriveServicesWithCount() {
    const counts: Record<string, number> = {};
    for (const t of traces.value) {
      const svc = t.rootService || "unknown";
      counts[svc] = (counts[svc] || 0) + 1;
      // Also count secondary services
      if (t.services) {
        for (const s of t.services) {
          if (s !== svc) counts[s] = (counts[s] || 0) + 1;
        }
      }
    }
    servicesWithCount.value = Object.entries(counts)
      .map(([name, traceCount]) => ({ name, traceCount }))
      .sort((a, b) => b.traceCount - a.traceCount);
  }

  async function fetchServicesWithCount(_start: number, _end: number) {
    // Derive from fetched traces instead of calling nonexistent backend endpoint
    deriveServicesWithCount();
  }

  async function fetchMonitorMetrics(start: number, end: number) {
    if (!monitorService.value) {
      monitorMetrics.value = [];
      return;
    }
    try {
      monitorMetrics.value = await tracesApi.getMonitorMetrics(
        monitorService.value,
        monitorSpanKind.value || undefined,
        start,
        end,
      );
    } catch (e) {
      console.error("Failed to fetch monitor metrics:", e);
    }
  }

  async function fetchOperationMetrics(start: number, end: number) {
    if (!monitorService.value) {
      operationMetrics.value = [];
      return;
    }
    try {
      operationMetrics.value = await tracesApi.getOperationMetrics(
        monitorService.value,
        monitorSpanKind.value || undefined,
        start,
        end,
      );
    } catch (e) {
      console.error("Failed to fetch operation metrics:", e);
    }
  }

  function setMonitorService(service: string | null) {
    monitorService.value = service;
  }

  function setMonitorSpanKind(spanKind: SpanKind | null) {
    monitorSpanKind.value = spanKind;
  }

  function updateFilter(updates: Partial<TraceFilterState>) {
    filterState.value = { ...filterState.value, ...updates };
  }

  function addTag(key: string, value: string) {
    filterState.value.tags = { ...filterState.value.tags, [key]: value };
  }

  function removeTag(key: string) {
    const { [key]: _, ...rest } = filterState.value.tags;
    filterState.value.tags = rest;
  }

  function clearFilterState() {
    filterState.value = {
      service: null,
      operation: null,
      tags: {},
      lookback: "1h",
      minDuration: null,
      maxDuration: null,
      limit: 20,
    };
  }

  function toggleFilterSidebar() {
    filterSidebarCollapsed.value = !filterSidebarCollapsed.value;
  }

  return {
    // State
    traces,
    selectedTrace,
    selectedSpan,
    streamingSpans,
    services,
    operations,
    dependencies,
    heatmapData,
    latencyStats,
    errorCauses,
    flameGraphData,
    attributeComparisons,
    loading,
    error,
    total,
    selectedService,
    selectedOperation,
    minDuration,
    maxDuration,
    // Jaeger-like state
    scatterData,
    servicesWithCount,
    monitorMetrics,
    operationMetrics,
    monitorService,
    monitorSpanKind,
    filterState,
    filterSidebarCollapsed,
    // Getters
    hasTraces,
    filteredTraces,
    traceSpans,
    traceServices,
    serviceOperations,
    errorTraceCount,
    // Actions
    fetchTraces,
    fetchTraceById,
    fetchRecentTraces,
    fetchServices,
    fetchOperations,
    fetchDependencies,
    fetchHeatmap,
    fetchLatencyStats,
    fetchErrorCauses,
    fetchFlameGraphData,
    fetchAttributeComparisons,
    searchTraces,
    addStreamingSpan,
    selectTrace,
    selectSpan,
    setServiceFilter,
    setOperationFilter,
    setDurationFilter,
    clearFilters,
    clearSelection,
    clearTraces,
    // Jaeger-like actions
    fetchScatterData,
    fetchServicesWithCount,
    deriveServicesWithCount,
    fetchMonitorMetrics,
    fetchOperationMetrics,
    setMonitorService,
    setMonitorSpanKind,
    updateFilter,
    addTag,
    removeTag,
    clearFilterState,
    toggleFilterSidebar,
  };
});

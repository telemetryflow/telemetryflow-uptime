/**
 * useNamespaceDetail — detail-drawer state, per-namespace chart series, inline
 * namespace logs, events and raw-JSON view for the K8S Namespace page.
 *
 * Extracted verbatim from namespace.vue. Behavior, mock/real branching and
 * store interactions are identical to the original.
 */
import { computed, ref } from "vue";
import type { ComputedRef, Ref } from "vue";
import type { Router } from "vue-router";
import { generateChartSeries } from "@/utils/telemetry";
import { useResourceEvents } from "@/composables/useResourceEvents";
import { kubernetesApi } from "@/api/kubernetes";
import type { PodLogLine } from "@/api/kubernetes";
import config from "@/config";
import type { useKubernetesStore } from "@/store";
import type { NamespaceTableData } from "./useNamespaceData";

interface UseNamespaceDetailArgs {
  k8sStore: ReturnType<typeof useKubernetesStore>;
  mockTimeOpts: ComputedRef<{ start: number; end: number }>;
  router: Router;
}

export function useNamespaceDetail(args: UseNamespaceDetailArgs) {
  const { k8sStore, mockTimeOpts, router } = args;

  // Detail drawer state
  const showDetailDrawer = ref(false);
  const selectedNamespace = ref<NamespaceTableData | null>(null);

  // Events for namespace detail
  const {
    events: namespaceEvents,
    loading: nsEventsLoading,
    fetchK8sEvents: fetchNsEvents,
  } = useResourceEvents();

  // ── Inline Logs ──────────────────────────────────────────────
  const inlineLogs = ref<PodLogLine[]>([]);
  const inlineLogsLoading = ref(false);
  const inlineLogsError = ref("");
  const inlineLogsSearch = ref("");
  const inlineLogsVisible = ref(false);

  function handleViewDetails(row: NamespaceTableData) {
    selectedNamespace.value = row;
    showDetailDrawer.value = true;
    // Reset inline logs when switching namespaces
    inlineLogs.value = [];
    inlineLogsVisible.value = false;
    inlineLogsError.value = "";
    inlineLogsSearch.value = "";
    const clusterId = k8sStore.selectedClusterId;
    if (clusterId && !config.useMock) {
      fetchNsEvents(clusterId, { namespace: row.name });
    }
  }

  // Navigate to logs with namespace filter
  function viewNamespaceLogs() {
    if (!selectedNamespace.value) return;
    const query: Record<string, string> = {
      namespace: selectedNamespace.value.name,
    };
    if (k8sStore.selectedClusterId) query.cluster = k8sStore.selectedClusterId;
    // Target by route NAME — path "/logs" hits a string redirect that strips query.
    router.push({ name: "Logs", query });
  }

  async function loadInlineLogs() {
    const clusterId = k8sStore.selectedClusterId;
    if (!clusterId) return;

    inlineLogsVisible.value = true;
    inlineLogsLoading.value = true;
    inlineLogsError.value = "";
    inlineLogs.value = [];

    try {
      const result = await kubernetesApi.getClusterLogs(clusterId, {
        namespace: selectedNamespace.value?.name,
        limit: config.limitDataMax,
      });
      inlineLogs.value = result.logs;
    } catch (err: any) {
      inlineLogsError.value = err?.message ?? "Failed to load logs";
    } finally {
      inlineLogsLoading.value = false;
    }
  }

  const filteredInlineLogs = computed(() => {
    if (!inlineLogsSearch.value) return inlineLogs.value;
    const q = inlineLogsSearch.value.toLowerCase();
    return inlineLogs.value.filter((l) => l.logLine.toLowerCase().includes(q));
  });

  // Generate time series data for selected namespace's CPU usage
  const selectedNamespaceCpuSeries = computed(() => {
    if (!selectedNamespace.value) return [];
    const ns = selectedNamespace.value;
    if (config.useMock) {
      const cpuValue = parseInt(ns.cpuUsage.replace(/[^0-9]/g, ""), 10) || 100;
      return [
        generateChartSeries(
          ns.name,
          cpuValue,
          cpuValue * 0.15,
          mockTimeOpts.value,
        ),
      ];
    }
    // Real mode: find matching series from store (populated from ClickHouse)
    const match = k8sStore.cpuByNamespace.find((s) => s.name === ns.name);
    if (match) return [match];
    return [];
  });

  // Generate time series data for selected namespace's memory usage
  const selectedNamespaceMemorySeries = computed(() => {
    if (!selectedNamespace.value) return [];
    const ns = selectedNamespace.value;
    if (config.useMock) {
      let memValue = 256;
      const memStr = ns.memoryUsage;
      if (memStr.includes("Gi")) memValue = parseFloat(memStr) * 1024;
      else if (memStr.includes("Mi")) memValue = parseFloat(memStr);
      return [
        generateChartSeries(
          ns.name,
          memValue,
          memValue * 0.1,
          mockTimeOpts.value,
        ),
      ];
    }
    // Real mode: find matching series from store (populated from ClickHouse)
    const match = k8sStore.memoryByNamespace.find((s) => s.name === ns.name);
    if (match) return [match];
    return [];
  });

  // ── Mini Graph Display Values (derived from series last data point) ─────────
  const nsCpuDisplayValue = computed(() => {
    const series = selectedNamespaceCpuSeries.value;
    if (series.length > 0 && series[0].data.length > 0) {
      // Series data is in millicores (from handler: v * 1000)
      const lastMillicores = series[0].data[series[0].data.length - 1][1];
      const ns = selectedNamespace.value;
      const formatted =
        lastMillicores >= 1000
          ? `${(lastMillicores / 1000).toFixed(1)} cores`
          : `${Math.round(lastMillicores)} m`;
      if (!ns) return formatted;
      return ns.cpuQuota ? `${formatted}/${ns.cpuQuota}` : formatted;
    }
    const ns = selectedNamespace.value;
    if (!ns) return "0";
    return ns.cpuQuota ? `${ns.cpuUsage}/${ns.cpuQuota}` : ns.cpuUsage;
  });

  const nsMemoryDisplayValue = computed(() => {
    const series = selectedNamespaceMemorySeries.value;
    if (series.length > 0 && series[0].data.length > 0) {
      // Series data is in GiB (from handler: v / 1024^3)
      const lastGiB = series[0].data[series[0].data.length - 1][1];
      let formatted: string;
      if (lastGiB >= 1) formatted = `${lastGiB.toFixed(1)} GiB`;
      else if (lastGiB >= 0.001)
        formatted = `${(lastGiB * 1024).toFixed(0)} MiB`;
      else formatted = `${(lastGiB * 1024 * 1024).toFixed(0)} KiB`;
      const ns = selectedNamespace.value;
      if (!ns) return formatted;
      return ns.memoryQuota ? `${formatted}/${ns.memoryQuota}` : formatted;
    }
    const ns = selectedNamespace.value;
    if (!ns) return "0";
    return ns.memoryQuota
      ? `${ns.memoryUsage}/${ns.memoryQuota}`
      : ns.memoryUsage;
  });

  return {
    showDetailDrawer,
    selectedNamespace,
    handleViewDetails,
    viewNamespaceLogs,
    inlineLogs,
    inlineLogsLoading,
    inlineLogsError,
    inlineLogsSearch,
    inlineLogsVisible,
    loadInlineLogs,
    filteredInlineLogs,
    selectedNamespaceCpuSeries,
    selectedNamespaceMemorySeries,
    nsCpuDisplayValue,
    nsMemoryDisplayValue,
    namespaceEvents,
    nsEventsLoading,
    fetchNsEvents,
  };
}

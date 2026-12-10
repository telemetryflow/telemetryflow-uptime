/**
 * useNodeDetail — detail-drawer state + derived series for the selected node.
 *
 * Extracted from nodes.vue / useNodesData to keep each unit focused. Behavior
 * is identical to the original inline implementation.
 */
import { computed, ref } from "vue";
import type { ComputedRef } from "vue";
import { useRouter } from "vue-router";
import { useResourceEvents } from "@/composables/useResourceEvents";
import { generateChartSeries } from "@/utils/telemetry";
import { kubernetesApi } from "@/api/kubernetes";
import type { PodLogLine } from "@/api/kubernetes";
import { useKubernetesStore } from "@/store";
import { findNodeSeries } from "./shared/nodeSeriesMatch";
import config from "@/config";
import type { NodeTableData } from "./useNodesData";

type ChartSeriesTimeOpts = Parameters<typeof generateChartSeries>[3];
type KubernetesStore = ReturnType<typeof useKubernetesStore>;

interface UseNodeDetailDeps {
  // Rich node objects (mock generator or normalized real nodes).
  actualNodeData: ComputedRef<any[]>;
  k8sStore: KubernetesStore;
  mockTimeOpts: ComputedRef<ChartSeriesTimeOpts>;
}

export function useNodeDetail(deps: UseNodeDetailDeps) {
  const { actualNodeData, k8sStore, mockTimeOpts } = deps;
  const router = useRouter();

  // Detail drawer state
  const showDetailDrawer = ref(false);
  const selectedNode = ref<NodeTableData | null>(null);

  // ── Inline Logs ──────────────────────────────────────────────
  const inlineLogs = ref<PodLogLine[]>([]);
  const inlineLogsLoading = ref(false);
  const inlineLogsError = ref("");
  const inlineLogsSearch = ref("");
  const inlineLogsVisible = ref(false);

  // Get events from the selected node data (mock) or live backend
  const { events: liveNodeEvents, fetchK8sEvents: fetchNodeEvents } =
    useResourceEvents();

  function handleViewDetails(row: NodeTableData) {
    selectedNode.value = row;
    showDetailDrawer.value = true;
    // Reset inline logs when switching nodes
    inlineLogs.value = [];
    inlineLogsVisible.value = false;
    inlineLogsError.value = "";
    inlineLogsSearch.value = "";
    // Fetch live events for this node
    const clusterId = k8sStore.selectedClusterId;
    if (clusterId && !config.useMock) {
      fetchNodeEvents(clusterId, { node: row.name });
    }
  }

  // Get actual K8sNode data for selected node (for detailed metrics)
  const selectedNodeData = computed(() => {
    if (!selectedNode.value) return null;
    return (
      actualNodeData.value.find((n) => n.name === selectedNode.value?.name) ||
      null
    );
  });

  // Detail chart series for selected node (works in both mock and real mode)
  const selectedNodeCpuSeries = computed(() => {
    if (!selectedNodeData.value) return [];
    const usagePercent = selectedNodeData.value.cpu?.usagePercent ?? 0;
    if (!config.useMock) {
      // Real mode: use node-level time series from store if available
      const nodeName = selectedNodeData.value.name;
      const series = findNodeSeries(k8sStore.nodeMetricsCpu, nodeName);
      if (series) return [series];
      return [];
    }
    return [
      generateChartSeries("CPU Usage %", usagePercent, 8, mockTimeOpts.value),
    ];
  });

  const selectedNodeMemorySeries = computed(() => {
    if (!selectedNodeData.value) return [];
    const usagePercent = selectedNodeData.value.memory?.usagePercent ?? 0;
    if (!config.useMock) {
      const nodeName = selectedNodeData.value.name;
      const series = findNodeSeries(k8sStore.nodeMetricsMemory, nodeName);
      if (series) return [series];
      return [];
    }
    return [
      generateChartSeries("Memory Usage %", usagePercent, 6, mockTimeOpts.value),
    ];
  });

  const selectedNodeDiskSeries = computed(() => {
    if (!selectedNodeData.value) return [];
    if (!config.useMock) {
      const nodeName = selectedNodeData.value.name;
      const series = findNodeSeries(k8sStore.diskByNode, nodeName);
      if (series) return [series];
      return [];
    }
    const diskUsed = parseFloat(selectedNodeData.value.disk?.used) || 50;
    return [
      generateChartSeries(
        "Disk Usage Gi",
        diskUsed,
        diskUsed * 0.1,
        mockTimeOpts.value,
      ),
    ];
  });

  const selectedNodeNetworkSeries = computed(() => {
    if (!selectedNodeData.value) return [];
    if (!config.useMock) {
      const nodeName = selectedNodeData.value.name;
      const series = findNodeSeries(k8sStore.networkByNode, nodeName);
      if (series) return [series];
      return [];
    }
    return [
      generateChartSeries(
        "Network MB/s",
        40,
        12,
        mockTimeOpts.value,
      ),
    ];
  });

  // ── Mini Graph Display Values (derived from series last data point) ─────────
  const cpuDisplayValue = computed(() => {
    const series = selectedNodeCpuSeries.value;
    if (series.length > 0 && series[0].data.length > 0) {
      const lastVal = series[0].data[series[0].data.length - 1][1];
      const capacity = selectedNodeData.value?.cpu?.capacity || "?";
      return `${lastVal.toFixed(1)}% of ${capacity} cores`;
    }
    const pct = selectedNodeData.value?.cpu?.usagePercent ?? 0;
    const capacity = selectedNodeData.value?.cpu?.capacity || "0";
    return `${pct.toFixed(1)}% of ${capacity} cores`;
  });

  const memoryDisplayValue = computed(() => {
    const series = selectedNodeMemorySeries.value;
    if (series.length > 0 && series[0].data.length > 0) {
      const lastVal = series[0].data[series[0].data.length - 1][1];
      const capacity = selectedNodeData.value?.memory?.capacity || "?";
      return `${lastVal.toFixed(1)}% of ${capacity}`;
    }
    const pct = selectedNodeData.value?.memory?.usagePercent ?? 0;
    const capacity = selectedNodeData.value?.memory?.capacity || "0";
    return `${pct.toFixed(1)}% of ${capacity}`;
  });

  const diskDisplayValue = computed(() => {
    const series = selectedNodeDiskSeries.value;
    if (series.length > 0 && series[0].data.length > 0) {
      const lastVal = series[0].data[series[0].data.length - 1][1];
      return `${lastVal.toFixed(1)} Gi`;
    }
    const used = selectedNodeData.value?.disk?.used || "0";
    const capacity = selectedNodeData.value?.disk?.capacity || "0";
    return `${used}/${capacity}`;
  });

  const nodeEvents = computed(() => {
    if (!selectedNodeData.value) return [];
    // Mock mode: use generated events
    const mockEvents = selectedNodeData.value.events || [];
    if (config.useMock && mockEvents.length > 0) return mockEvents;
    // Live mode: use fetched events
    if (liveNodeEvents.value.length > 0) return liveNodeEvents.value;
    return mockEvents;
  });

  // Navigate to logs with node filter
  function viewNodeLogs() {
    if (!selectedNode.value) return;
    const query: Record<string, string> = { node: selectedNode.value.name };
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
        node: selectedNode.value?.name,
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

  return {
    showDetailDrawer,
    selectedNode,
    selectedNodeData,
    selectedNodeCpuSeries,
    selectedNodeMemorySeries,
    selectedNodeDiskSeries,
    selectedNodeNetworkSeries,
    cpuDisplayValue,
    memoryDisplayValue,
    diskDisplayValue,
    nodeEvents,
    viewNodeLogs,
    inlineLogs,
    inlineLogsLoading,
    inlineLogsError,
    inlineLogsSearch,
    inlineLogsVisible,
    filteredInlineLogs,
    loadInlineLogs,
    handleViewDetails,
  };
}

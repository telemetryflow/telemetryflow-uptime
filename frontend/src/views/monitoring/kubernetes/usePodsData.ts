/**
 * usePodsData — composable owning all state, data fetching, timers, watchers,
 * lifecycle and handlers for the Kubernetes Pods page.
 *
 * Extracted verbatim from pods.vue to keep the page a thin orchestrator.
 * Behavior, data flow and store interactions are identical to the original.
 */
import { computed, ref, watch, onMounted, onUnmounted, h } from "vue";
import { useRouter } from "vue-router";
import { NTag } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import { useAppStore, useKubernetesStore } from "@/store";
import { formatAge } from "@/utils/format";
import {
  generatePods,
  generateNamespaces,
  K8S_NODES_BY_CLUSTER,
  renderResourceValue,
} from "@/utils/telemetry";
import type { K8sPod } from "@/utils/telemetry";
import { kubernetesApi } from "@/api/kubernetes";
import { useTableScroll } from "@/composables/useTableScroll";
import { usePagination } from "@/composables/usePagination";
import { usePodSeries } from "./usePodSeries";
import { usePodDetail } from "./usePodDetail";
import config from "@/config";

// Pod data interface for table
export interface PodTableData {
  key: string;
  name: string;
  namespace: string;
  status: string;
  restarts: number;
  cpu: string;
  cpuLimit: string;
  memory: string;
  memoryLimit: string;
  ephemeralStorage: string;
  ephemeralStorageLimit: string;
  node: string;
  age: string;
  qos: string;
}

import { useI18n } from "vue-i18n";
export function usePodsData() {
  const { t } = useI18n();
  // Router for navigation
  const router = useRouter();

  // Store
  const appStore = useAppStore();
  const k8sStore = useKubernetesStore();
  const mockTimeOpts = computed(() => ({
    start: appStore.globalTimeRange.start,
    end: appStore.globalTimeRange.end,
  }));

  // Current filter display label
  const currentFilterLabel = computed(() => {
    const regions = k8sStore.getRegions();
    const clusters = k8sStore.getClusters();
    const regionName = k8sStore.selectedRegionId
      ? regions.find((r) => r.id === k8sStore.selectedRegionId)?.displayName ||
        k8sStore.selectedRegionId
      : t('monitoring.kubernetes.shared.allRegions');
    const clusterName = k8sStore.selectedClusterId
      ? clusters.find((c) => c.id === k8sStore.selectedClusterId)?.displayName ||
        k8sStore.selectedClusterId
      : t('monitoring.kubernetes.shared.allClusters');
    return { regionName, clusterName };
  });

  // Real API pod data (populated when config.useMock = false)
  const realPods = ref<any[]>([]);
  const podsLoading = ref(false);

  async function loadRealPods() {
    const clusterId = k8sStore.selectedClusterId;
    if (!clusterId) {
      realPods.value = [];
      return;
    }
    podsLoading.value = true;
    try {
      realPods.value = await kubernetesApi.fetchPods(clusterId);
    } catch {
      realPods.value = [];
    } finally {
      podsLoading.value = false;
    }
  }

  // Initialize store on mount
  onMounted(async () => {
    await k8sStore.loadClusters();
    k8sStore.initializeSelection();
    if (!config.useMock) {
      await loadRealPods();
      // Fetch overview data to populate cpuThrottled, memoryWorkingSet, etc.
      if (!k8sStore.hasData) await k8sStore.fetchOverview();
    }
  });

  // Reload when cluster selection changes — reset sub-filters and re-fetch
  watch(
    () => k8sStore.selectedClusterId,
    () => {
      selectedNamespaces.value = [];
      selectedNodes.value = [];
      selectedPods.value = [];
      appliedNamespaces.value = [];
      appliedNodes.value = [];
      appliedPods.value = [];
      if (!config.useMock) loadRealPods();
    },
  );

  // Re-fetch time-series graphs when global time range changes
  watch(
    () => appStore.globalTimeRange,
    async () => {
      if (!config.useMock) await k8sStore.fetchOverview();
    },
    { deep: true },
  );

  // Auto-refresh timer driven by the global refresh interval
  let refreshTimer: ReturnType<typeof setInterval> | null = null;
  function startRefreshTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(() => {
        // Keep an OPEN detail drawer stable: skip the periodic refresh while it
        // is open so re-fetching the list can't reset the selection / snap the
        // drawer shut. Polling resumes once the user closes the drawer.
        if (showDetailDrawer.value) return;
        k8sStore.fetchOverview();
        if (!config.useMock) loadRealPods();
      }, appStore.refreshInterval);
    }
  }
  onMounted(() => startRefreshTimer());
  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });
  watch(() => appStore.refreshInterval, () => startRefreshTimer());

  // Pending filter state (what dropdowns show before Apply)
  const selectedNamespaces = ref<string[]>([]);
  const selectedNodes = ref<string[]>([]);
  const selectedPods = ref<string[]>([]);
  const searchQuery = ref("");

  // Applied filter state (committed on Apply button click)
  const appliedNamespaces = ref<string[]>([]);
  const appliedNodes = ref<string[]>([]);
  const appliedPods = ref<string[]>([]);

  // Base filtered pods — applied by both charts and datatable
  const filteredPodsForCharts = computed<any[]>(() => {
    const pods: any[] = config.useMock
      ? generatePods(k8sStore.selectedClusterId || undefined)
      : realPods.value;

    const ns = appliedNamespaces.value.filter((v) => v !== "");
    const nodes = appliedNodes.value.filter((v) => v !== "");
    const podNames = appliedPods.value.filter((v) => v !== "");

    if (!ns.length && !nodes.length && !podNames.length) return pods;

    return pods.filter((p: any) => {
      const podNs = p.namespace || p.namespace_name || p.namespaceName || "";
      const podNode = p.nodeName || p.node_name || "";
      const podName = p.name || "";
      return (
        (!ns.length || ns.includes(podNs)) &&
        (!nodes.length || nodes.includes(podNode)) &&
        (!podNames.length || podNames.includes(podName))
      );
    });
  });

  // Filter Options
  const filterOptions = computed(() => k8sStore.filterOptions);

  // Provider options
  const providerOptions = computed(() => [
    { label: t('monitoring.kubernetes.shared.allProvidersOption'), value: "" },
    ...filterOptions.value.providers.map((p) => ({
      label: p.label,
      value: p.value,
    })),
  ]);

  // Bind provider to store
  const selectedProvider = computed({
    get: () => k8sStore.selectedProvider,
    set: (val: string) => {
      if (val !== k8sStore.selectedProvider) {
        k8sStore.setProvider(val);
      }
    },
  });

  // Region options from store
  const regionOptions = computed(() => {
    const regions = k8sStore.getRegions();
    return [
      { label: t('monitoring.kubernetes.shared.allRegionsOption'), value: "" },
      ...regions.map((r) => ({ label: r.displayName, value: r.id })),
    ];
  });

  // Cluster options from store (filtered by selected region)
  const clusterOptions = computed(() => {
    void k8sStore.selectedRegionId; // Dependency for reactivity
    const clusters = k8sStore.getClusters();
    return [
      { label: t('monitoring.kubernetes.shared.allClustersOption'), value: "" },
      ...clusters.map((c) => ({ label: c.displayName, value: c.id })),
    ];
  });

  // Bind region to store
  const selectedRegion = computed({
    get: () => k8sStore.selectedRegionId,
    set: (val: string) => {
      if (val !== k8sStore.selectedRegionId) {
        k8sStore.setRegion(val);
      }
    },
  });

  // Bind cluster to store
  const selectedCluster = computed({
    get: () => k8sStore.selectedClusterId,
    set: (val: string) => {
      if (val !== k8sStore.selectedClusterId) {
        k8sStore.setCluster(val);
      }
    },
  });

  // Dynamic node options — mock: K8S_NODES_BY_CLUSTER, real: store filter options
  const nodeOptions = computed(() => {
    let nodeNames: string[] = [];
    if (config.useMock) {
      const clusterId = k8sStore.selectedClusterId;
      if (clusterId) {
        nodeNames = (K8S_NODES_BY_CLUSTER[clusterId] || []).map((n) => n.name);
      } else {
        const allNodes = new Set<string>();
        Object.values(K8S_NODES_BY_CLUSTER).forEach((nodes) => {
          nodes.forEach((n) => allNodes.add(n.name));
        });
        nodeNames = Array.from(allNodes).sort();
      }
    } else {
      nodeNames = k8sStore.filterOptions.nodes.map((n) => n.value);
    }
    return [
      { label: t('monitoring.kubernetes.shared.allNodesOption'), value: "" },
      ...nodeNames.map((name) => ({ label: name, value: name })),
    ];
  });

  // Dynamic namespace options — mock: from generator, real: store filter options
  const namespaceOptions = computed(() => {
    let namespaceNames: string[] = [];
    if (config.useMock) {
      const clusterId = k8sStore.selectedClusterId || undefined;
      namespaceNames = generateNamespaces(clusterId)
        .map((ns) => ns.name)
        .sort();
    } else {
      namespaceNames = k8sStore.filterOptions.namespaces.map((ns) => ns.value);
    }
    return [
      { label: t('monitoring.kubernetes.shared.allNamespacesOption'), value: "" },
      ...namespaceNames.map((name) => ({ label: name, value: name })),
    ];
  });

  // Dynamic pod options — mock: from generator, real: store filter options
  const podOptions = computed(() => {
    let podNames: string[] = [];
    if (config.useMock) {
      const clusterId = k8sStore.selectedClusterId || undefined;
      podNames = generatePods(clusterId)
        .map((p) => p.name)
        .sort();
    } else {
      podNames = k8sStore.filterOptions.pods.map((p) => p.value);
    }
    return [
      { label: t('monitoring.kubernetes.shared.allPods'), value: "" },
      ...podNames.map((name) => ({ label: name, value: name })),
    ];
  });

  // Pod stat aggregates + chart time-series (dedicated composable)
  const {
    podStats,
    podHealth,
    podTimeSeries,
    cpuUsageByPod,
    memoryUsageByPod,
    cpuThrottled,
    memoryWorkingSet,
    restartsByPod,
    oomKilledPods,
    podsByQoS,
    containerStatus,
  } = usePodSeries({
    filteredPodsForCharts,
    appliedNamespaces,
    appliedPods,
    mockTimeOpts,
    k8sStore,
  });

  // Transform K8sPod to table data
  function transformPodToTableData(pod: K8sPod, index: number): PodTableData {
    const container = pod.containers[0];
    return {
      key: String(index + 1),
      name: pod.name,
      namespace: pod.namespace,
      status: pod.phase,
      restarts: pod.restartCount,
      cpu: String(container?.resources.requests.cpu || "0m"),
      cpuLimit: String(container?.resources.limits.cpu || "0m"),
      memory: String(container?.resources.requests.memory || "0Mi"),
      memoryLimit: String(container?.resources.limits.memory || "0Mi"),
      ephemeralStorage: String(
        container?.resources.requests.ephemeralStorage || "1Gi",
      ),
      ephemeralStorageLimit: String(
        container?.resources.limits.ephemeralStorage || "5Gi",
      ),
      node: pod.nodeName,
      age: formatAge(pod.startTime),
      qos: pod.qosClass,
    };
  }

  /// Transform real backend KubernetesPodEntity to table data
  function transformRealPodToTableData(pod: any, index: number): PodTableData {
    const containers: any[] = Array.isArray(pod.containers) ? pod.containers : [];
    const firstContainer = containers[0] || {};
    // CPU request in millicores → display as "250m" or "-"
    const cpuReq = firstContainer?.cpuRequest ?? firstContainer?.cpu_request;
    const cpuLim = firstContainer?.cpuLimit ?? firstContainer?.cpu_limit;
    const memReq =
      firstContainer?.memoryRequest ?? firstContainer?.memory_request;
    const memLim = firstContainer?.memoryLimit ?? firstContainer?.memory_limit;
    return {
      key: pod.id || String(index + 1),
      name: pod.name || "-",
      namespace:
        pod.namespace_name ||
        pod.namespaceName ||
        pod.namespace ||
        pod.namespaceId ||
        pod.namespace_id ||
        "-",
      status: pod.phase || "Unknown",
      restarts: pod.restartCount || pod.restart_count || 0,
      cpu: cpuReq != null ? `${cpuReq}m` : "0m",
      memory: memReq != null ? `${Math.round(memReq / (1024 * 1024))}Mi` : "0Mi",
      cpuLimit: cpuLim != null ? `${cpuLim}m` : "0m",
      memoryLimit:
        memLim != null ? `${Math.round(memLim / (1024 * 1024))}Mi` : "0Mi",
      ephemeralStorage: "1Gi",
      ephemeralStorageLimit: "5Gi",
      node:
        pod.node_name ||
        pod.nodeName ||
        (pod.node_id ? pod.node_id.slice(0, 8) + "…" : "-"),
      age: formatAge(
        pod.created_at ??
          pod.createdAt ??
          pod.start_time ??
          pod.startTime ??
          Date.now(),
      ),
      qos: pod.qosClass || pod.qos_class || "-",
    };
  }

  // Pod table data — uses filteredPodsForCharts so table and charts always share the same filter
  const podTableData = computed<PodTableData[]>(() => {
    if (config.useMock) {
      return (filteredPodsForCharts.value as K8sPod[]).map((pod, index) =>
        transformPodToTableData(pod, index),
      );
    }
    return filteredPodsForCharts.value.map((pod, index) =>
      transformRealPodToTableData(pod, index),
    );
  });

  // Filtered table data — namespace/node/pod already applied via filteredPodsForCharts,
  // only apply search here so charts and datatable always stay in sync
  const filteredTableData = computed<PodTableData[]>(() => {
    if (!searchQuery.value.trim()) return podTableData.value;
    const query = searchQuery.value.toLowerCase().trim();
    return podTableData.value.filter(
      (pod) =>
        pod.name.toLowerCase().includes(query) ||
        pod.namespace.toLowerCase().includes(query) ||
        pod.status.toLowerCase().includes(query) ||
        pod.node.toLowerCase().includes(query) ||
        pod.qos.toLowerCase().includes(query),
    );
  });

  // Status color mapping
  const statusColorMap: Record<
    string,
    "success" | "warning" | "info" | "error" | "default"
  > = {
    Running: "success",
    Pending: "warning",
    Succeeded: "info",
    Failed: "error",
    Unknown: "default",
  };

  // QoS color mapping
  const qosColorMap: Record<string, "success" | "warning" | "info"> = {
    Guaranteed: "success",
    Burstable: "warning",
    BestEffort: "info",
  };

  // Describe drawer state (full describe from backend API)
  const showDescribeDrawer = ref(false);
  const describePodId = ref("");

  // Table scroll detection for mobile
  const tableContainerRef = ref<HTMLElement | null>(null);
  const { isScrolledToEnd } = useTableScroll(tableContainerRef);
  const { resetPagination } = usePagination(10);
  watch(searchQuery, resetPagination);

  // Detail drawer state + derived series + inline logs (dedicated sub-composable)
  const detail = usePodDetail({
    k8sStore,
    appStore,
    mockTimeOpts,
    realPods,
    router,
  });
  const {
    showDetailDrawer,
    selectedPod,
    selectedFullPod,
    handleViewDetails,
    selectedPodCpuSeries,
    selectedPodMemorySeries,
    selectedPodDiskSeries,
    podCpuDisplayValue,
    podMemoryDisplayValue,
    podStorageDisplayValue,
    selectedPodNetworkSeries,
    podNetworkDisplayValue,
    podLogs,
    podLogsLoading,
    podLogsError,
    podLogsSearch,
    podLogsVisible,
    viewPodLogs,
    filteredPodLogs,
    navigateToFullPodLogs,
    podEvents,
    formatEventTime,
  } = detail;

  // Section badge info
  const sectionInfo = computed(() => ({
    overview: { count: 6, label: t('monitoring.kubernetes.shared.metrics'), color: "primary" },
    resources: { count: 4, label: t('monitoring.kubernetes.shared.charts'), color: "success" },
    health: { count: 4, label: t('monitoring.kubernetes.shared.charts'), color: "warning" },
    list: { count: filteredTableData.value.length, label: t('monitoring.kubernetes.pods.listUnit'), color: "info" },
  }));

  // Table columns with sorters and action
  const podColumns: Array<
    DataTableColumns<PodTableData>[number] & { subtitle?: string }
  > = [
    {
      title: t('monitoring.kubernetes.shared.colName'),
      subtitle: t('monitoring.kubernetes.shared.colNameSubResource'),
      key: "name",
      sorter: "default",
      defaultSortOrder: "ascend",
      ellipsis: { tooltip: true },
      minWidth: 220,
    },
    {
      title: t('monitoring.kubernetes.shared.colNamespace'),
      subtitle: t('monitoring.kubernetes.shared.colNamespaceSub'),
      key: "namespace",
      ellipsis: { tooltip: true },
      sorter: "default",
      width: 180,
    },
    {
      title: t('monitoring.kubernetes.shared.colStatus'),
      subtitle: t('monitoring.kubernetes.shared.subLifecycle'),
      key: "status",
      width: 130,
      sorter: "default",
      align: "center",
      render(row) {
        const color = statusColorMap[row.status] || "default";
        return h(
          NTag,
          { type: color, size: "small", bordered: false },
          { default: () => row.status },
        );
      },
    },
    {
      title: t('monitoring.kubernetes.pods.restarts'),
      subtitle: t('monitoring.kubernetes.pods.subRestartCount'),
      key: "restarts",
      sorter: (a, b) => a.restarts - b.restarts,
      width: 110,
    },
    { title: t('monitoring.kubernetes.shared.cpu'), subtitle: t('monitoring.kubernetes.shared.subUsage'), key: "cpu", sorter: "default", width: 130 },
    {
      title: t('monitoring.kubernetes.shared.memory'),
      subtitle: t('monitoring.kubernetes.shared.subUsage'),
      key: "memory",
      sorter: "default",
      width: 130,
      render(row) {
        return renderResourceValue(row.memory);
      },
    },
    {
      title: t('monitoring.kubernetes.shared.node'),
      subtitle: t('monitoring.kubernetes.pods.subHost'),
      key: "node",
      sorter: "default",
      ellipsis: { tooltip: true },
      width: 150,
    },
    {
      title: t('monitoring.kubernetes.pods.qosShort'),
      subtitle: t('monitoring.kubernetes.pods.subQos'),
      key: "qos",
      width: 130,
      sorter: "default",
      render(row) {
        const color = qosColorMap[row.qos] || "info";
        return h(
          NTag,
          { type: color, size: "small", bordered: false },
          { default: () => row.qos },
        );
      },
    },
    { title: t('monitoring.kubernetes.shared.colAge'), subtitle: t('monitoring.kubernetes.shared.colAgeSub'), key: "age", sorter: "default", width: 110 },
    {
      title: t('monitoring.kubernetes.shared.actionCol'),
      key: "action",
      width: 100,
      align: "center" as const,
      fixed: "right" as const,
      render(row) {
        return h(TfoTableActions, {
          actions: [
            { key: "view", icon: "magnify", label: t('monitoring.kubernetes.shared.viewDetails') },
            { key: "describe", icon: "catalog", label: t('monitoring.kubernetes.shared.fullDescribe') },
          ],
          onAction: (key: string) => {
            if (key === "view") {
              handleViewDetails(row);
            } else if (key === "describe") {
              // Find the pod ID from realPods (backend) for describe API
              const realPod = realPods.value.find(
                (p: any) => p.name === row.name,
              );
              if (realPod?.id) {
                describePodId.value = realPod.id;
                showDescribeDrawer.value = true;
              }
            }
          },
        });
      },
    },
  ];

  // Export functions
  function exportToCSV() {
    const headers = [
      "Name",
      "Namespace",
      "Status",
      "Restarts",
      "CPU",
      "Memory",
      "Node",
      "QoS",
      "Age",
    ];
    const rows = filteredTableData.value.map((pod) => [
      pod.name,
      pod.namespace,
      pod.status,
      pod.restarts.toString(),
      pod.cpu,
      pod.memory,
      pod.node,
      pod.qos,
      pod.age,
    ]);
    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.join(",")),
    ].join("\n");
    downloadFile(csvContent, "pods-list.csv", "text/csv");
  }

  function exportToJSON() {
    const jsonContent = JSON.stringify(
      filteredTableData.value.map(({ key, ...rest }) => rest),
      null,
      2,
    );
    downloadFile(jsonContent, "pods-list.json", "application/json");
  }

  function downloadFile(content: string, filename: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function refreshData() {
    // Commit pending → applied (syncs charts + datatable)
    appliedNamespaces.value = [...selectedNamespaces.value];
    appliedNodes.value = [...selectedNodes.value];
    appliedPods.value = [...selectedPods.value];
    resetPagination();
    // Re-fetch real pods if cluster is selected
    if (!config.useMock && k8sStore.selectedClusterId) {
      loadRealPods();
    }
  }

  function resetFilters() {
    selectedNamespaces.value = [];
    selectedNodes.value = [];
    selectedPods.value = [];
    appliedNamespaces.value = [];
    appliedNodes.value = [];
    appliedPods.value = [];
    resetPagination();
    k8sStore.resetAllFilters();
  }

  return {
    // stores (for template store bindings)
    k8sStore,
    // filter labels + options
    currentFilterLabel,
    providerOptions,
    regionOptions,
    clusterOptions,
    nodeOptions,
    namespaceOptions,
    podOptions,
    selectedProvider,
    selectedRegion,
    selectedCluster,
    selectedNamespaces,
    selectedNodes,
    selectedPods,
    searchQuery,
    // sections data
    podStats,
    podHealth,
    podTimeSeries,
    cpuUsageByPod,
    memoryUsageByPod,
    cpuThrottled,
    memoryWorkingSet,
    restartsByPod,
    oomKilledPods,
    podsByQoS,
    containerStatus,
    sectionInfo,
    // table
    podColumns,
    filteredTableData,
    tableContainerRef,
    isScrolledToEnd,
    // detail drawer
    showDetailDrawer,
    selectedPod,
    selectedFullPod,
    handleViewDetails,
    statusColorMap,
    qosColorMap,
    selectedPodCpuSeries,
    selectedPodMemorySeries,
    selectedPodDiskSeries,
    podCpuDisplayValue,
    podMemoryDisplayValue,
    podStorageDisplayValue,
    selectedPodNetworkSeries,
    podNetworkDisplayValue,
    podEvents,
    formatEventTime,
    // inline logs
    podLogs,
    podLogsLoading,
    podLogsError,
    podLogsSearch,
    podLogsVisible,
    viewPodLogs,
    filteredPodLogs,
    navigateToFullPodLogs,
    // describe drawer
    showDescribeDrawer,
    describePodId,
    // loading
    podsLoading,
    // actions
    exportToCSV,
    exportToJSON,
    refreshData,
    resetFilters,
  };
}

/**
 * useNodesData — composable owning all state, data fetching, timers,
 * watchers, lifecycle and handlers for the Kubernetes Nodes page.
 *
 * Extracted verbatim from nodes.vue to keep the page a thin orchestrator.
 * Behavior, data flow and store interactions are identical to the original.
 */
import { computed, ref, watch, onMounted, onUnmounted, h } from "vue";
import { NTag } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { formatAge } from "@/utils/format";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import { useAppStore, useKubernetesStore } from "@/store";
import { findNodeSeries } from "./shared/nodeSeriesMatch";
import {
  generateNodes,
  K8S_NODES_BY_CLUSTER,
  renderResourceValue,
} from "@/utils/telemetry";
import type { K8sNode } from "@/utils/telemetry";
import { kubernetesApi } from "@/api/kubernetes";
import { useTableScroll } from "@/composables/useTableScroll";
import { usePagination } from "@/composables/usePagination";
import { useNodeDetail } from "./useNodeDetail";
import { useNodeSeries } from "./useNodeSeries";
import config from "@/config";

// Node data interface for table
export interface NodeTableData {
  key: string;
  name: string;
  status: string;
  role: string;
  version: string;
  cpu: string;
  memory: string;
  pods: number;
  age: string;
  internalIP: string;
}

import { useI18n } from "vue-i18n";
export function useNodesData() {
  const { t } = useI18n();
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

  // Real API node data (populated when config.useMock = false)
  const realNodes = ref<any[]>([]);
  const nodesLoading = ref(false);

  async function loadRealNodes() {
    const clusterId = k8sStore.selectedClusterId;
    if (!clusterId) {
      realNodes.value = [];
      return;
    }
    nodesLoading.value = true;
    try {
      realNodes.value = await kubernetesApi.fetchNodes(clusterId);
    } catch {
      realNodes.value = [];
    } finally {
      nodesLoading.value = false;
    }
  }

  // Initialize store on mount
  onMounted(async () => {
    await k8sStore.loadClusters();
    k8sStore.initializeSelection();
    if (!config.useMock) {
      await loadRealNodes();
      // Fetch overview for node conditions + fetch node metrics for CPU/Memory %
      if (!k8sStore.hasData) await k8sStore.fetchOverview();
      await k8sStore.fetchNodeMetrics(k8sStore.selectedClusterId);
    }
  });

  // Reload when cluster selection changes (real mode only)
  watch(
    () => k8sStore.selectedClusterId,
    async (id) => {
      selectedNodes.value = [];
      appliedNodes.value = [];
      resetPagination();
      if (!config.useMock) {
        loadRealNodes();
        await k8sStore.fetchNodeMetrics(id);
      }
    },
  );

  // Re-fetch time-series graphs when global time range changes
  watch(
    () => appStore.globalTimeRange,
    async () => {
      if (!config.useMock) {
        await k8sStore.fetchOverview();
        await k8sStore.fetchNodeMetrics(k8sStore.selectedClusterId);
      }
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
        if (!config.useMock) {
          k8sStore.fetchNodeMetrics(k8sStore.selectedClusterId);
          loadRealNodes();
        }
      }, appStore.refreshInterval);
    }
  }
  onMounted(() => startRefreshTimer());
  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });
  watch(() => appStore.refreshInterval, () => startRefreshTimer());

  // Pending filter state (dropdowns)
  const selectedNodes = ref<string[]>([]);
  const searchQuery = ref("");

  // Applied filter state (committed on Apply)
  const appliedNodes = ref<string[]>([]);

  const { resetPagination } = usePagination(10);
  watch(searchQuery, resetPagination);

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

  // Dynamic node options — mock: from K8S_NODES_BY_CLUSTER, real: from store filter options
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

  // Normalize backend NodeResponseDto to mock-compatible shape for downstream computeds
  // Backend returns snake_case from raw SQL (cpu_capacity, memory_capacity, kubernetes_version, etc.)
  function normalizeRealNode(node: any): any {
    const cpuStr = node.cpuCapacity ?? node.cpu_capacity ?? "0";
    const cpuMatch = cpuStr.match(/^(\d+(?:\.\d+)?)(m)?$/);
    const cpuCores = cpuMatch
      ? cpuMatch[2] === "m"
        ? parseInt(cpuMatch[1], 10) / 1000
        : parseFloat(cpuMatch[1])
      : 0;

    const memRaw = node.memoryCapacity ?? node.memory_capacity ?? "0";
    const memBytes = parseInt(memRaw, 10);
    const memGi = memBytes > 0 ? memBytes / 1024 ** 3 : 0;
    const memStr =
      memGi >= 1
        ? `${Math.round(memGi)}Gi`
        : `${Math.round(memBytes / 1024 ** 2)}Mi`;

    const condRaw = node.conditions;
    const condArray: any[] = Array.isArray(condRaw) ? condRaw : [];
    const conditions = {
      DiskPressure: condArray.some(
        (c) => c.type === "DiskPressure" && c.status === "True",
      ),
      MemoryPressure: condArray.some(
        (c) => c.type === "MemoryPressure" && c.status === "True",
      ),
      PIDPressure: condArray.some(
        (c) => c.type === "PIDPressure" && c.status === "True",
      ),
      NetworkUnavailable: condArray.some(
        (c) => c.type === "NetworkUnavailable" && c.status === "True",
      ),
    };

    const rolesRaw = node.roles;
    const roles: string[] = Array.isArray(rolesRaw)
      ? rolesRaw
      : typeof rolesRaw === "string"
        ? rolesRaw.split(",").map((r: string) => r.trim())
        : [];

    return {
      ...node,
      cpu: {
        capacity: String(cpuCores > 0 ? Math.round(cpuCores * 10) / 10 : cpuStr),
        usagePercent: 0,
      },
      memory: { capacity: memStr, usagePercent: 0 },
      roles,
      conditions,
      pods: { running: 0, capacity: node.podCapacity ?? node.pod_capacity ?? 0 },
      kubeletVersion:
        node.kubernetesVersion ??
        node.kubernetes_version ??
        node.kubeletVersion ??
        "-",
      createdAt:
        (node.createdAt ?? node.created_at)
          ? new Date(node.createdAt ?? node.created_at).getTime()
          : Date.now(),
    };
  }

  // Get actual K8sNode data — mock: generator, real: normalized from realNodes ref
  // In real mode, enrich cpu/memory usagePercent from ClickHouse node metrics store
  const actualNodeData = computed(() => {
    if (config.useMock) {
      const clusterId = k8sStore.selectedClusterId || undefined;
      return generateNodes(clusterId);
    }
    const nodes = realNodes.value.map(normalizeRealNode);
    const cpuSeries = k8sStore.nodeMetricsCpu;
    const memSeries = k8sStore.nodeMetricsMemory;
    if (cpuSeries.length === 0 && memSeries.length === 0) return nodes;
    return nodes.map((node) => {
      // Exact → longest-prefix match (see shared/nodeSeriesMatch.ts): a plain
      // startsWith find made several nodes share one series → identical rows.
      const cs = findNodeSeries(cpuSeries, node.name);
      const ms = findNodeSeries(memSeries, node.name);
      const cpuUsagePercent = cs?.data?.length
        ? (cs.data[cs.data.length - 1]?.[1] ?? 0)
        : 0;
      const memUsagePercent = ms?.data?.length
        ? (ms.data[ms.data.length - 1]?.[1] ?? 0)
        : 0;
      return {
        ...node,
        cpu: { ...node.cpu, usagePercent: cpuUsagePercent },
        memory: { ...node.memory, usagePercent: memUsagePercent },
      };
    });
  });

  // Filtered actual node data based on applied filters (charts + table share same source)
  const filteredActualNodes = computed(() => {
    let nodes = actualNodeData.value;
    const validNodes = appliedNodes.value.filter((n) => n !== "");
    if (validNodes.length > 0) {
      nodes = nodes.filter((node) => validNodes.includes(node.name));
    }
    return nodes;
  });

  // Capacity aggregates, node stats and chart time-series (dedicated composable)
  const {
    nodeStats,
    cpuCapacity,
    memoryCapacity,
    nodeTimeSeries,
    cpuByNode,
    memoryByNode,
    diskByNode,
    networkByNode,
    diskPressure,
    memoryPressure,
    pidPressure,
    networkUnavailable,
  } = useNodeSeries({ filteredActualNodes, mockTimeOpts, k8sStore });

  // Transform mock K8sNode to table data
  function transformNodeToTableData(node: K8sNode, index: number): NodeTableData {
    const role =
      node.roles.includes("control-plane") || node.roles.includes("master")
        ? "master"
        : "worker";
    return {
      key: String(index + 1),
      name: node.name,
      status: node.status,
      role,
      version: node.kubeletVersion,
      cpu: `${node.cpu.capacity} cores`,
      memory: node.memory.capacity,
      pods: node.pods.running,
      age: formatAge(node.createdAt),
      internalIP: node.internalIP,
    };
  }

  // Transform real backend KubernetesNodeEntity to table data
  function transformRealNodeToTableData(node: any, index: number): NodeTableData {
    const roles: string[] = Array.isArray(node.roles) ? node.roles : [];
    const role =
      roles.includes("control-plane") || roles.includes("master")
        ? "master"
        : "worker";
    const internalIP =
      node.internalIP ||
      node.internal_ip ||
      node.labels?.["kubernetes.io/hostname"] ||
      "-";
    return {
      key: node.id || String(index + 1),
      name: node.name || "-",
      status: node.status || "Unknown",
      role,
      version: node.kubernetesVersion || node.kubernetes_version || "-",
      cpu: (() => {
        const raw = node.cpuCapacity ?? node.cpu_capacity ?? "";
        if (!raw) return "-";
        // Already has suffix like "2000m" or "4 cores"
        if (typeof raw === "string" && /[a-zA-Z]/.test(raw)) return raw;
        // Plain number (cores) — format with suffix
        const num = Number(raw);
        if (!isNaN(num) && num > 0) {
          return num >= 1 ? `${num} cores` : `${Math.round(num * 1000)}m`;
        }
        return String(raw);
      })(),
      memory: (() => {
        const raw = node.memoryCapacity ?? node.memory_capacity ?? "";
        const bytes = parseInt(raw, 10);
        if (!isNaN(bytes) && bytes > 0) {
          const gib = bytes / 1024 ** 3;
          return gib >= 1
            ? `${Math.round(gib)}Gi`
            : `${Math.round(bytes / 1024 ** 2)}Mi`;
        }
        return raw || "-";
      })(),
      pods: node.podCapacity || node.pod_capacity || 0,
      age:
        (node.createdAt ?? node.created_at)
          ? formatAge(node.createdAt ?? node.created_at)
          : "-",
      internalIP,
    };
  }

  // Node table data — uses filteredActualNodes so charts and table share same filter
  const nodeTableData = computed<NodeTableData[]>(() => {
    if (config.useMock) {
      return (filteredActualNodes.value as K8sNode[]).map((node, index) =>
        transformNodeToTableData(node, index),
      );
    }
    return filteredActualNodes.value.map((node: any, index) =>
      transformRealNodeToTableData(node, index),
    );
  });

  // Filtered table data — applied filters already in nodeTableData, only apply search here
  const filteredTableData = computed<NodeTableData[]>(() => {
    if (!searchQuery.value.trim()) return nodeTableData.value;
    const query = searchQuery.value.toLowerCase().trim();
    return nodeTableData.value.filter(
      (node) =>
        node.name.toLowerCase().includes(query) ||
        node.status.toLowerCase().includes(query) ||
        node.role.toLowerCase().includes(query) ||
        node.version.toLowerCase().includes(query) ||
        node.internalIP.toLowerCase().includes(query),
    );
  });

  // Status color mapping
  const statusColorMap: Record<string, "success" | "error" | "default"> = {
    Ready: "success",
    NotReady: "error",
    Unknown: "default",
  };

  // Role color mapping
  const roleColorMap: Record<string, "info" | "warning"> = {
    master: "info",
    worker: "warning",
  };

  // Describe drawer state
  const showDescribeDrawer = ref(false);
  const describeNodeId = ref("");

  // Table scroll detection for mobile
  const tableContainerRef = ref<HTMLElement | null>(null);
  const { isScrolledToEnd } = useTableScroll(tableContainerRef);

  // Detail drawer state + derived series (dedicated sub-composable)
  const detail = useNodeDetail({ actualNodeData, k8sStore, mockTimeOpts });
  const {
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
  } = detail;


  // Table columns with sorters and action
  const nodeColumns: Array<
    DataTableColumns<NodeTableData>[number] & { subtitle?: string }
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
      title: t('monitoring.kubernetes.shared.colStatus'),
      subtitle: t('monitoring.kubernetes.shared.subLifecycle'),
      key: "status",
      sorter: "default",
      align: "center",
      width: 130,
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
      title: t('monitoring.kubernetes.nodes.role'),
      subtitle: t('monitoring.kubernetes.nodes.subRole'),
      key: "role",
      sorter: "default",
      align: "center",
      width: 130,
      render(row) {
        const color = roleColorMap[row.role] || "info";
        return h(
          NTag,
          { type: color, size: "small", bordered: false },
          { default: () => row.role },
        );
      },
    },
    {
      title: t('monitoring.kubernetes.shared.colVersion'),
      subtitle: t('monitoring.kubernetes.nodes.subKubelet'),
      key: "version",
      sorter: "default",
      align: "center",
      width: 180,
      render(row) {
        return h(
          NTag,
          { size: "small", bordered: true, round: true, type: "info" },
          { default: () => row.version },
        );
      },
    },
    {
      title: t('monitoring.kubernetes.shared.cpu'),
      subtitle: t('monitoring.kubernetes.shared.subUsage'),
      key: "cpu",
      sorter: "default",
      align: "center",
      width: 130,
    },
    {
      title: t('monitoring.kubernetes.shared.memory'),
      subtitle: t('monitoring.kubernetes.shared.subUsage'),
      key: "memory",
      sorter: "default",
      align: "center",
      width: 130,
      render(row) {
        return renderResourceValue(row.memory);
      },
    },
    {
      title: t('monitoring.kubernetes.shared.pods'),
      subtitle: t('monitoring.kubernetes.nodes.subScheduled'),
      key: "pods",
      sorter: (a, b) => a.pods - b.pods,
      align: "center",
      width: 110,
    },
    {
      title: t('monitoring.kubernetes.nodes.internalIP'),
      subtitle: t('monitoring.kubernetes.services.colClusterIPSub'),
      key: "internalIP",
      sorter: "default",
      align: "center",
      width: 180,
      render(row) {
        return h(
          NTag,
          {
            size: "small",
            bordered: true,
            round: true,
            type: "warning",
            style: {
              fontFamily: "'SF Mono', Monaco, Consolas, monospace",
              fontSize: "0.75rem",
            },
          },
          { default: () => row.internalIP },
        );
      },
    },
    {
      title: t('monitoring.kubernetes.shared.colAge'),
      subtitle: t('monitoring.kubernetes.shared.colAgeSub'),
      key: "age",
      sorter: "default",
      align: "right",
      width: 110,
    },
    {
      title: t('monitoring.kubernetes.shared.actions'),
      key: "action",
      align: "center" as const,
      fixed: "right" as const,
      width: 100,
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
              const realNode = realNodes.value.find(
                (n: any) => n.name === row.name,
              );
              if (realNode?.id) {
                describeNodeId.value = realNode.id;
                showDescribeDrawer.value = true;
              }
            }
          },
        });
      },
    },
  ];

  // Section badge info
  const sectionInfo = computed(() => ({
    overview: { count: 5, label: t('monitoring.kubernetes.shared.metrics'), color: "primary" },
    resources: { count: 4, label: t('monitoring.kubernetes.shared.charts'), color: "success" },
    conditions: { count: 4, label: t('monitoring.kubernetes.shared.charts'), color: "warning" },
    list: {
      count: filteredTableData.value.length,
      label: t('monitoring.kubernetes.nodes.listUnit'),
      color: "info",
    },
  }));

  // Export functions
  function exportToCSV() {
    const headers = [
      "Name",
      "Status",
      "Role",
      "Version",
      "CPU",
      "Memory",
      "Pods",
      "Internal IP",
      "Age",
    ];
    const rows = filteredTableData.value.map((node) => [
      node.name,
      node.status,
      node.role,
      node.version,
      node.cpu,
      node.memory,
      node.pods.toString(),
      node.internalIP,
      node.age,
    ]);
    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.join(",")),
    ].join("\n");
    downloadFile(csvContent, "nodes-list.csv", "text/csv");
  }

  function exportToJSON() {
    const jsonContent = JSON.stringify(
      filteredTableData.value.map(({ key, ...rest }) => rest),
      null,
      2,
    );
    downloadFile(jsonContent, "nodes-list.json", "application/json");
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
    appliedNodes.value = [...selectedNodes.value];
    resetPagination();
    if (!config.useMock && k8sStore.selectedClusterId) {
      loadRealNodes();
    }
  }

  function resetFilters() {
    selectedNodes.value = [];
    appliedNodes.value = [];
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
    selectedProvider,
    selectedRegion,
    selectedCluster,
    selectedNodes,
    searchQuery,
    // sections data
    nodeStats,
    cpuCapacity,
    memoryCapacity,
    nodeTimeSeries,
    cpuByNode,
    memoryByNode,
    diskByNode,
    networkByNode,
    diskPressure,
    memoryPressure,
    pidPressure,
    networkUnavailable,
    sectionInfo,
    // table
    nodeColumns,
    filteredTableData,
    tableContainerRef,
    isScrolledToEnd,
    // detail drawer
    showDetailDrawer,
    selectedNode,
    selectedNodeData,
    roleColorMap,
    cpuDisplayValue,
    memoryDisplayValue,
    diskDisplayValue,
    selectedNodeCpuSeries,
    selectedNodeMemorySeries,
    selectedNodeDiskSeries,
    selectedNodeNetworkSeries,
    nodeEvents,
    viewNodeLogs,
    // inline logs
    inlineLogs,
    inlineLogsLoading,
    inlineLogsError,
    inlineLogsSearch,
    inlineLogsVisible,
    filteredInlineLogs,
    loadInlineLogs,
    // describe drawer
    showDescribeDrawer,
    describeNodeId,
    // actions
    exportToCSV,
    exportToJSON,
    refreshData,
    resetFilters,
  };
}

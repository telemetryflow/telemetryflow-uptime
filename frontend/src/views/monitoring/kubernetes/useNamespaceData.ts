/**
 * useNamespaceData — composable owning all state, data fetching, timers,
 * watchers, lifecycle and handlers for the Kubernetes Namespace page.
 *
 * Extracted verbatim from namespace.vue to keep the page a thin orchestrator.
 * Behavior, data flow and store interactions are identical to the original.
 */
import { computed, ref, watch, onMounted, onUnmounted, h } from "vue";
import { useRouter } from "vue-router";
import { NTag } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import { useAppStore, useKubernetesStore } from "@/store";
import { generateNamespaces, K8S_ALL_CLUSTERS } from "@/utils/telemetry";
import type { K8sNamespace } from "@/utils/telemetry";
import { kubernetesApi } from "@/api/kubernetes";
import { useTableScroll } from "@/composables/useTableScroll";
import { usePagination } from "@/composables/usePagination";
import { formatAge } from "@/utils/format";
import { useNamespaceSeries } from "./useNamespaceSeries";
import { useNamespaceDetail } from "./useNamespaceDetail";
import config from "@/config";

// Namespace data interface for table
export interface NamespaceTableData {
  key: string;
  name: string;
  status: string;
  pods: number;
  podsQuota?: number;
  deployments: number;
  services: number;
  cpuUsage: string;
  cpuQuota?: string;
  memoryUsage: string;
  memoryQuota?: string;
  age: string;
}

import { useI18n } from "vue-i18n";
export function useNamespaceData() {
  const { t } = useI18n();
  // Store
  const appStore = useAppStore();
  const k8sStore = useKubernetesStore();
  const mockTimeOpts = computed(() => ({
    start: appStore.globalTimeRange.start,
    end: appStore.globalTimeRange.end,
  }));

  // Router for navigation
  const router = useRouter();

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

  // Live namespace data
  const liveNamespaces = ref<any[]>([]);

  async function loadRealNamespaces() {
    if (config.useMock) return;
    const clusterId = k8sStore.selectedClusterId;
    if (!clusterId) return;
    try {
      liveNamespaces.value =
        await kubernetesApi.fetchNamespaceDetails(clusterId);
    } catch {
      liveNamespaces.value = [];
    }
  }

  // Initialize store on mount
  onMounted(async () => {
    await k8sStore.loadClusters();
    k8sStore.initializeSelection();
    // Fetch overview to populate store data (cpuByNamespace, etc.)
    if (!k8sStore.hasData) await k8sStore.fetchOverview();
    if (!config.useMock) await loadRealNamespaces();
  });

  watch(
    () => k8sStore.selectedClusterId,
    () => {
      selectedNamespaces.value = [];
      appliedNamespaces.value = [];
      resetPagination();
      if (!config.useMock) loadRealNamespaces();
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
        if (!config.useMock) loadRealNamespaces();
      }, appStore.refreshInterval);
    }
  }
  onMounted(() => startRefreshTimer());
  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });
  watch(() => appStore.refreshInterval, () => startRefreshTimer());

  // Pending filter state
  const selectedNamespaces = ref<string[]>([]);
  const searchQuery = ref("");

  // Applied filter state (committed on Apply)
  const appliedNamespaces = ref<string[]>([]);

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

  // Dynamic namespace options — mock: from generator, real: store filter options
  const namespaceOptions = computed(() => {
    let namespaceNames: string[] = [];
    if (config.useMock) {
      const clusterId = k8sStore.selectedClusterId;
      if (clusterId) {
        namespaceNames = generateNamespaces(clusterId).map((ns) => ns.name);
      } else {
        const allNamespaces = new Set<string>();
        K8S_ALL_CLUSTERS.forEach((cluster) => {
          cluster.namespaces.forEach((ns) => allNamespaces.add(ns));
        });
        namespaceNames = Array.from(allNamespaces).sort();
      }
    } else {
      namespaceNames = k8sStore.filterOptions.namespaces.map((ns) => ns.value);
    }
    return [
      { label: t('monitoring.kubernetes.shared.allNamespacesOption'), value: "" },
      ...namespaceNames.map((name) => ({ label: name, value: name })),
    ];
  });

  // Filtered live namespaces — base for charts + table
  const filteredLiveNamespaces = computed<any[]>(() => {
    const ns = config.useMock
      ? generateNamespaces(k8sStore.selectedClusterId || undefined)
      : liveNamespaces.value;
    const valid = appliedNamespaces.value.filter((v) => v !== "");
    if (!valid.length) return ns;
    return ns.filter((n: any) => valid.includes(n.name));
  });

  // Stat aggregates, resource quotas + chart time-series (dedicated composable)
  const {
    namespaceStats,
    cpuQuota,
    memoryQuota,
    namespaceTimeSeries,
    cpuByNamespace,
    memoryByNamespace,
    podsByNamespace,
    resourceQuotaUsage,
    deploymentsByNamespace,
    servicesByNamespace,
    ingressByNamespace,
    configMapsByNamespace,
  } = useNamespaceSeries({
    k8sStore,
    mockTimeOpts,
    filteredLiveNamespaces,
    liveNamespaces,
  });

  // Transform K8sNamespace to table data
  function transformNamespaceToTableData(
    namespace: K8sNamespace,
    index: number,
  ): NamespaceTableData {
    // Generate realistic resource data based on namespace name
    const isSystem =
      namespace.name.includes("kube") || namespace.name.includes("system");
    const isMonitoring =
      namespace.name.includes("monitoring") ||
      namespace.name.includes("logging");
    const isProduction =
      namespace.name.includes("ecommerce") ||
      namespace.name.includes("production");

    const basePods = isProduction ? 35 : isSystem ? 15 : isMonitoring ? 8 : 5;
    const baseDeployments = isProduction
      ? 12
      : isSystem
        ? 6
        : isMonitoring
          ? 4
          : 2;
    const baseServices = isProduction
      ? 15
      : isSystem
        ? 8
        : isMonitoring
          ? 5
          : 3;
    const baseCpu = isProduction
      ? 2000
      : isSystem
        ? 500
        : isMonitoring
          ? 400
          : 100;
    const baseMemory = isProduction
      ? 4096
      : isSystem
        ? 1024
        : isMonitoring
          ? 1024
          : 256;

    // Get quota information if available
    const quota = namespace.resourceQuota;

    return {
      key: String(index + 1),
      name: namespace.name,
      status: namespace.status,
      pods: basePods + Math.floor(Math.random() * 10),
      podsQuota: quota?.pods.hard,
      deployments: baseDeployments + Math.floor(Math.random() * 3),
      services: baseServices + Math.floor(Math.random() * 5),
      cpuUsage: `${baseCpu + Math.floor(Math.random() * 200)} m`,
      cpuQuota: quota?.cpu.hard,
      memoryUsage:
        baseMemory >= 1024
          ? `${(baseMemory / 1024).toFixed(1)} Gi`
          : `${baseMemory} Mi`,
      memoryQuota: quota?.memory.hard,
      age: formatAge(namespace.createdAt),
    };
  }

  // Transform real backend namespace entity to table data — NO random variance
  // Enrich CPU/Memory from ClickHouse time-series (k8sStore.cpuByNamespace) when backend doesn't provide them
  function transformRealNamespaceToTableData(
    ns: any,
    index: number,
  ): NamespaceTableData {
    const quota = ns.resourceQuota ?? null;

    // Enrich CPU/Memory from ClickHouse overview time-series if backend doesn't include them
    let cpuUsage = ns.cpuUsage ?? ns.cpu_usage ?? undefined;
    let memoryUsage = ns.memoryUsage ?? ns.memory_usage ?? undefined;

    if (!cpuUsage || cpuUsage === "-") {
      const cpuSeries = k8sStore.cpuByNamespace.find(
        (s) => s.name === (ns.name || ""),
      );
      if (cpuSeries?.data?.length) {
        const lastVal = cpuSeries.data[cpuSeries.data.length - 1][1];
        cpuUsage =
          lastVal >= 1000
            ? `${(lastVal / 1000).toFixed(1)} cores`
            : `${Math.round(lastVal)} m`;
      }
    }

    if (!memoryUsage || memoryUsage === "-") {
      const memSeries = k8sStore.memoryByNamespace.find(
        (s) => s.name === (ns.name || ""),
      );
      if (memSeries?.data?.length) {
        const lastGiB = memSeries.data[memSeries.data.length - 1][1];
        // Value from ClickHouse handler is already in GiB
        if (lastGiB >= 1) memoryUsage = `${lastGiB.toFixed(1)} GiB`;
        else if (lastGiB >= 0.001)
          memoryUsage = `${(lastGiB * 1024).toFixed(0)} MiB`;
        else if (lastGiB > 0)
          memoryUsage = `${(lastGiB * 1024 * 1024).toFixed(0)} KiB`;
        else memoryUsage = "0 B";
      }
    }

    return {
      key: ns.id || String(index + 1),
      name: ns.name || "-",
      status: ns.status || ns.phase || "Active",
      pods: ns.podCount ?? ns.pod_count ?? 0,
      podsQuota: quota?.pods?.hard ?? quota?.pods ?? undefined,
      deployments: ns.deploymentCount ?? ns.deployment_count ?? 0,
      services: ns.serviceCount ?? ns.service_count ?? 0,
      cpuUsage: cpuUsage ?? "-",
      cpuQuota: quota?.cpu?.hard ?? quota?.cpu ?? undefined,
      memoryUsage: memoryUsage ?? "-",
      memoryQuota: quota?.memory?.hard ?? quota?.memory ?? undefined,
      age:
        (ns.createdAt ?? ns.created_at)
          ? formatAge(ns.createdAt ?? ns.created_at)
          : "-",
    };
  }

  // Namespace table data — uses filteredLiveNamespaces so charts + table share same filter
  const namespaceTableData = computed<NamespaceTableData[]>(() => {
    if (config.useMock) {
      return (filteredLiveNamespaces.value as K8sNamespace[]).map((ns, index) =>
        transformNamespaceToTableData(ns, index),
      );
    }
    return filteredLiveNamespaces.value.map((ns, index) =>
      transformRealNamespaceToTableData(ns, index),
    );
  });

  // Filtered table data — applied filters already in namespaceTableData, only search here
  const filteredTableData = computed<NamespaceTableData[]>(() => {
    if (!searchQuery.value.trim()) return namespaceTableData.value;
    const query = searchQuery.value.toLowerCase().trim();
    return namespaceTableData.value.filter(
      (ns) =>
        ns.name.toLowerCase().includes(query) ||
        ns.status.toLowerCase().includes(query),
    );
  });

  // Status color mapping
  const statusColorMap: Record<string, "success" | "warning"> = {
    Active: "success",
    Terminating: "warning",
  };

  // Table scroll detection for mobile
  const tableContainerRef = ref<HTMLElement | null>(null);
  const { isScrolledToEnd } = useTableScroll(tableContainerRef);

  // Detail drawer state + derived series + inline logs (dedicated sub-composable)
  const detail = useNamespaceDetail({ k8sStore, mockTimeOpts, router });
  const {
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
  } = detail;

  // Table columns with sorters and action
  const namespaceColumns: Array<
    DataTableColumns<NamespaceTableData>[number] & { subtitle?: string }
  > = [
    {
      title: t('monitoring.kubernetes.shared.colName'),
      subtitle: t('monitoring.kubernetes.shared.colNamespaceSub'),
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
      width: 130,
      sorter: "default",
      align: "center",
      render(row) {
        const color = statusColorMap[row.status] || "success";
        return h(
          NTag,
          { type: color, size: "small", bordered: false },
          { default: () => row.status },
        );
      },
    },
    {
      title: t('monitoring.kubernetes.shared.pods'),
      subtitle: t('monitoring.kubernetes.namespace.subRunningPods'),
      key: "pods",
      sorter: (a, b) => a.pods - b.pods,
      align: "center",
      width: 110,
    },
    {
      title: t('monitoring.kubernetes.shared.deployments'),
      subtitle: t('monitoring.kubernetes.namespace.subWorkloadCount'),
      key: "deployments",
      align: "center",
      sorter: (a, b) => a.deployments - b.deployments,
      width: 150,
    },
    {
      title: t('monitoring.kubernetes.shared.services'),
      subtitle: t('monitoring.kubernetes.namespace.subExposedSvc'),
      key: "services",
      sorter: (a, b) => a.services - b.services,
      align: "center",
      width: 140,
    },
    {
      title: t('monitoring.kubernetes.shared.cpuUsage'),
      subtitle: t('monitoring.kubernetes.shared.subUsage'),
      key: "cpuUsage",
      sorter: "default",
      align: "center",
      width: 130,
    },
    {
      title: t('monitoring.kubernetes.shared.memory'),
      subtitle: t('monitoring.kubernetes.shared.subUsage'),
      key: "memoryUsage",
      sorter: "default",
      align: "center",
      width: 130,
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
      title: t('monitoring.kubernetes.shared.actionCol'),
      key: "action",
      width: 100,
      align: "center" as const,
      fixed: "right" as const,
      render(row) {
        return h(TfoTableActions, {
          actions: [{ key: "view", icon: "magnify", label: t('monitoring.kubernetes.shared.viewDetails') }],
          onAction: () => handleViewDetails(row),
        });
      },
    },
  ];

  // Section badge info
  const sectionInfo = computed(() => ({
    overview: { count: 6, label: t('monitoring.kubernetes.shared.metrics'), color: "primary" },
    resources: { count: 3, label: t('monitoring.kubernetes.shared.charts'), color: "success" },
    workloads: { count: 3, label: t('monitoring.kubernetes.shared.charts'), color: "info" },
    list: {
      count: filteredTableData.value.length,
      label: t('monitoring.kubernetes.namespace.listUnit'),
      color: "warning",
    },
  }));

  // Export functions
  function exportToCSV() {
    const headers = [
      "Name",
      "Status",
      "Pods",
      "Deployments",
      "Services",
      "CPU Usage",
      "Memory Usage",
      "Age",
    ];
    const rows = filteredTableData.value.map((ns: NamespaceTableData) => [
      ns.name,
      ns.status,
      ns.pods.toString(),
      ns.deployments.toString(),
      ns.services.toString(),
      ns.cpuUsage,
      ns.memoryUsage,
      ns.age,
    ]);
    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.join(",")),
    ].join("\n");
    downloadFile(csvContent, "namespaces-list.csv", "text/csv");
  }

  function exportToJSON() {
    const jsonContent = JSON.stringify(
      filteredTableData.value.map(
        ({ key: _key, ...rest }: NamespaceTableData) => rest,
      ),
      null,
      2,
    );
    downloadFile(jsonContent, "namespaces-list.json", "application/json");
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
    appliedNamespaces.value = [...selectedNamespaces.value];
    resetPagination();
    if (!config.useMock && k8sStore.selectedClusterId) {
      loadRealNamespaces();
    }
  }

  function resetFilters() {
    selectedNamespaces.value = [];
    appliedNamespaces.value = [];
    resetPagination();
    k8sStore.resetAllFilters();
  }

  return {
    // filter labels + options
    currentFilterLabel,
    providerOptions,
    regionOptions,
    clusterOptions,
    namespaceOptions,
    selectedProvider,
    selectedRegion,
    selectedCluster,
    selectedNamespaces,
    searchQuery,
    // sections data
    namespaceStats,
    cpuQuota,
    memoryQuota,
    namespaceTimeSeries,
    cpuByNamespace,
    memoryByNamespace,
    podsByNamespace,
    resourceQuotaUsage,
    deploymentsByNamespace,
    servicesByNamespace,
    ingressByNamespace,
    configMapsByNamespace,
    sectionInfo,
    // table
    namespaceColumns,
    filteredTableData,
    tableContainerRef,
    isScrolledToEnd,
    // detail drawer
    showDetailDrawer,
    selectedNamespace,
    statusColorMap,
    selectedNamespaceCpuSeries,
    selectedNamespaceMemorySeries,
    nsCpuDisplayValue,
    nsMemoryDisplayValue,
    namespaceEvents,
    nsEventsLoading,
    // inline logs
    inlineLogs,
    inlineLogsLoading,
    inlineLogsError,
    inlineLogsSearch,
    inlineLogsVisible,
    loadInlineLogs,
    filteredInlineLogs,
    viewNamespaceLogs,
    // actions
    exportToCSV,
    exportToJSON,
    refreshData,
    resetFilters,
  };
}

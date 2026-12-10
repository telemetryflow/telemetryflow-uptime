/**
 * useDeploymentData — composable owning all state, data fetching, timers,
 * watchers, lifecycle and handlers for the Kubernetes Deployment page.
 *
 * Extracted verbatim from deployment.vue to keep the page a thin orchestrator.
 * Behavior, data flow and store interactions are identical to the original.
 */
import { computed, ref, watch, onMounted, onUnmounted, h } from "vue";
import { useRouter } from "vue-router";
import { NTag } from "naive-ui";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import { formatAge } from "@/utils/format";
import { useAppStore, useKubernetesStore } from "@/store";
import {
  generateChartSeries,
  generateDeployments,
  K8S_ALL_CLUSTERS,
  getNamespacesByCluster,
} from "@/utils/telemetry";
import type { K8sDeployment } from "@/utils/telemetry";
import { SERVICE_METADATA } from "@/mocks/shared";
import { kubernetesApi } from "@/api/kubernetes";
import type { PodLogLine } from "@/api/kubernetes";
import { useTableScroll } from "@/composables/useTableScroll";
import { usePagination } from "@/composables/usePagination";
import config from "@/config";

// Deployment data interface for table
export interface DeploymentTableData {
  key: string;
  name: string;
  namespace: string;
  ready: string;
  upToDate: number;
  available: number;
  strategy: string;
  age: string;
  images: string;
}

import { useI18n } from "vue-i18n";
export function useDeploymentData() {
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

  // Live deployment data
  const liveDeployments = ref<any[]>([]);

  async function loadRealDeployments() {
    if (config.useMock) return;
    const clusterId = k8sStore.selectedClusterId;
    if (!clusterId) return;
    try {
      liveDeployments.value = await kubernetesApi.fetchDeployments(clusterId);
    } catch {
      liveDeployments.value = [];
    }
  }

  // Initialize store on mount
  onMounted(async () => {
    await k8sStore.loadClusters();
    k8sStore.initializeSelection();
    if (!config.useMock) {
      k8sStore.fetchNamespaces();
      await loadRealDeployments();
    }
  });

  watch(
    () => k8sStore.selectedClusterId,
    () => {
      selectedNamespaces.value = [];
      selectedDeployments.value = [];
      appliedNamespaces.value = [];
      appliedDeployments.value = [];
      resetPagination();
      if (!config.useMock) loadRealDeployments();
    },
  );

  // Re-fetch time-series graphs when global time range changes
  async function refreshTelemetry() {
    if (!config.useMock) {
      await k8sStore.fetchOverview();
      await loadRealDeployments();
    }
  }
  watch(() => appStore.globalTimeRange, refreshTelemetry, { deep: true });

  // Restart auto-refresh timer when the refresh interval changes
  let refreshTimer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0)
      refreshTimer = setInterval(() => {
        // Keep an OPEN detail drawer stable: skip the periodic refresh while it
        // is open so re-fetching the list can't reset the selection / snap the
        // drawer shut. Polling resumes once the user closes the drawer.
        if (showDetailDrawer.value) return;
        void refreshTelemetry();
      }, appStore.refreshInterval);
  }
  onMounted(startTimer);
  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });
  watch(() => appStore.refreshInterval, startTimer);

  // Pending filter state
  const selectedNamespaces = ref<string[]>([]);
  const selectedDeployments = ref<string[]>([]);
  const searchQuery = ref("");

  // Applied filter state (committed on Apply)
  const appliedNamespaces = ref<string[]>([]);
  const appliedDeployments = ref<string[]>([]);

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

  // Dynamic namespace options — mock: from cluster utils, real: from store
  const namespaceOptions = computed(() => {
    let namespaces: string[] = [];

    if (config.useMock) {
      const clusterId = k8sStore.selectedClusterId;
      if (clusterId) {
        namespaces = getNamespacesByCluster(clusterId);
      } else {
        const allNamespaces = new Set<string>();
        K8S_ALL_CLUSTERS.forEach((cluster) => {
          cluster.namespaces.forEach((ns) => allNamespaces.add(ns));
        });
        namespaces = Array.from(allNamespaces).sort();
      }
    } else {
      namespaces = [...k8sStore.namespaces].sort();
    }

    return [
      { label: t('monitoring.kubernetes.shared.allNamespacesOption'), value: "" },
      ...namespaces.map((ns) => ({ label: ns, value: ns })),
    ];
  });

  // Dynamic deployment options — mock: from generator, real: from API filter options
  const deploymentOptions = computed(() => {
    let deploymentNames: string[] = [];

    if (config.useMock) {
      const clusterId = k8sStore.selectedClusterId || undefined;
      deploymentNames = generateDeployments(clusterId)
        .map((d) => d.name)
        .sort();
    } else {
      deploymentNames = k8sStore.filterOptions.deployments
        .map((d) => d.value)
        .sort();
    }

    return [
      { label: t('monitoring.kubernetes.shared.allDeployments'), value: "" },
      ...deploymentNames.map((name) => ({ label: name, value: name })),
    ];
  });

  // Use telemetry helper for mock data generation
  // generateChartSeries(name, baseValue, variance) imported from @/utils/telemetry

  // Filtered deployments base — charts + table share this
  const filteredDeploymentsBase = computed<any[]>(() => {
    const deps: any[] = config.useMock
      ? generateDeployments(k8sStore.selectedClusterId || undefined)
      : liveDeployments.value;
    const ns = appliedNamespaces.value.filter((v) => v !== "");
    const names = appliedDeployments.value.filter((v) => v !== "");
    if (!ns.length && !names.length) return deps;
    return deps.filter((d: any) => {
      const depNs = d.namespace || "";
      const depName = d.name || "";
      return (
        (!ns.length || ns.includes(depNs)) &&
        (!names.length || names.includes(depName))
      );
    });
  });

  // Deployment stats — derived from filteredDeploymentsBase
  const deploymentStats = computed(() => {
    const deps = filteredDeploymentsBase.value;
    if (config.useMock) {
      const available = deps.filter((d: any) => {
        const ready = d.replicas?.ready ?? 0;
        const desired = d.replicas?.desired ?? 0;
        return desired > 0 && ready >= desired;
      }).length;
      return {
        total: deps.length,
        available,
        progressing: 0,
        degraded: deps.length - available,
        paused: 0,
      };
    }
    return {
      total: deps.length || (k8sStore.overviewData?.deployments ?? 0),
      available: deps.filter((d: any) => d.healthStatus === "healthy").length,
      progressing: deps.filter((d: any) => d.healthStatus === "progressing")
        .length,
      degraded: deps.filter(
        (d: any) => d.healthStatus === "degraded" || d.healthStatus === "failed",
      ).length,
      paused: 0,
    };
  });

  // Deployment time series — mock: with variance, real: from ClickHouse overview store
  const deploymentTimeSeries = computed(() => {
    if (config.useMock) {
      return [
        generateChartSeries("Available", 25, 2, mockTimeOpts.value),
        generateChartSeries("Progressing", 2, 1, mockTimeOpts.value),
        generateChartSeries("Degraded", 1, 1, mockTimeOpts.value),
      ];
    }
    // Real: use resource count time-series from ClickHouse overview
    return k8sStore.resourceCountTimeSeries.length > 0
      ? k8sStore.resourceCountTimeSeries
      : [];
  });

  // Replicas data — mock: with variance, real: prefer CH time-series (accumulated gauge)
  const desiredReplicas = computed(() => {
    if (config.useMock) {
      const deps = filteredDeploymentsBase.value;
      return deps.map((d) =>
        generateChartSeries(
          d.name,
          d.replicas?.desired ?? 0,
          0,
          mockTimeOpts.value,
        ),
      );
    }
    return k8sStore.depDesiredReplicasTs.length > 0
      ? k8sStore.depDesiredReplicasTs
      : [];
  });

  const availableReplicas = computed(() => {
    if (config.useMock) {
      const deps = filteredDeploymentsBase.value;
      return deps.map((d) =>
        generateChartSeries(
          d.name,
          d.replicas?.available ?? 0,
          0.5,
          mockTimeOpts.value,
        ),
      );
    }
    return k8sStore.depAvailableReplicasTs.length > 0
      ? k8sStore.depAvailableReplicasTs
      : [];
  });

  const unavailableReplicas = computed(() => {
    if (config.useMock) {
      const deps = filteredDeploymentsBase.value;
      return deps
        .filter((d) => (d.replicas?.desired ?? 0) > (d.replicas?.available ?? 0))
        .map((d) =>
          generateChartSeries(
            d.name,
            (d.replicas?.desired ?? 0) - (d.replicas?.available ?? 0),
            0.3,
            mockTimeOpts.value,
          ),
        );
    }
    return k8sStore.depUnavailableReplicasTs.length > 0
      ? k8sStore.depUnavailableReplicasTs
      : [];
  });

  const updatedReplicas = computed(() => {
    if (config.useMock) {
      const deps = filteredDeploymentsBase.value;
      return deps.map((d) =>
        generateChartSeries(
          d.name,
          d.replicas?.updated ?? d.replicas?.desired ?? 0,
          0.5,
          mockTimeOpts.value,
        ),
      );
    }
    return k8sStore.depUpdatedReplicasTs.length > 0
      ? k8sStore.depUpdatedReplicasTs
      : [];
  });

  // Get image for deployment
  function getDeploymentImage(name: string): string {
    if (config.useMock) {
      const metadata = SERVICE_METADATA[name as keyof typeof SERVICE_METADATA];
      if (metadata) {
        return `telemetryflow/${name}:${metadata.version}`;
      }
    }
    return `${name}:latest`;
  }

  // Transform K8sDeployment to table data
  function transformDeploymentToTableData(
    deployment: K8sDeployment,
    index: number,
  ): DeploymentTableData {
    return {
      key: String(index + 1),
      name: deployment.name,
      namespace: deployment.namespace,
      ready: `${deployment.replicas.ready}/${deployment.replicas.desired}`,
      upToDate: deployment.replicas.updated,
      available: deployment.replicas.available,
      strategy: deployment.strategy.type,
      age: formatAge(deployment.createdAt),
      images: getDeploymentImage(deployment.name),
    };
  }

  // Deployment table data — uses filteredDeploymentsBase so charts + table stay in sync
  const deploymentTableData = computed<DeploymentTableData[]>(() =>
    filteredDeploymentsBase.value.map((dep, index) =>
      transformDeploymentToTableData(dep, index),
    ),
  );

  // Filtered table data — search only (filters already applied in filteredDeploymentsBase)
  const filteredTableData = computed<DeploymentTableData[]>(() => {
    if (!searchQuery.value.trim()) return deploymentTableData.value;
    const query = searchQuery.value.toLowerCase().trim();
    return deploymentTableData.value.filter(
      (dep) =>
        dep.name.toLowerCase().includes(query) ||
        dep.namespace.toLowerCase().includes(query) ||
        dep.strategy.toLowerCase().includes(query) ||
        dep.images.toLowerCase().includes(query),
    );
  });

  // Stat panel row (8 cards, real derived values) — rendered before the filter
  const deploymentStatPanels = computed(() => {
    const rows = filteredTableData.value;
    const namespaces = new Set(rows.map((r) => r.namespace));
    let desiredSum = 0;
    let readySum = 0;
    for (const r of rows) {
      const [readyStr, desiredStr] = r.ready.split("/");
      readySum += Number(readyStr) || 0;
      desiredSum += Number(desiredStr) || 0;
    }
    const upToDateSum = rows.reduce((s, r) => s + (r.upToDate || 0), 0);
    const s = deploymentStats.value;
    return [
      { label: t("monitoring.kubernetes.deployment.statTotal"), value: s.total, icon: "carbon:deployment-pattern", accent: "primary" as const },
      { label: t("monitoring.kubernetes.deployment.statAvailable"), value: s.available, icon: "carbon:checkmark-outline", accent: "success" as const },
      { label: t("monitoring.kubernetes.deployment.statProgressing"), value: s.progressing, icon: "carbon:in-progress", accent: "info" as const },
      { label: t("monitoring.kubernetes.deployment.statDegraded"), value: s.degraded, icon: "carbon:warning", accent: "warning" as const },
      { label: t("monitoring.kubernetes.deployment.statNamespaces"), value: namespaces.size, icon: "carbon:box", accent: "info" as const },
      { label: t("monitoring.kubernetes.deployment.statDesiredReplicas"), value: desiredSum, icon: "carbon:copy", accent: "primary" as const },
      { label: t("monitoring.kubernetes.deployment.statReadyReplicas"), value: readySum, icon: "carbon:container-services", accent: "success" as const },
      { label: t("monitoring.kubernetes.deployment.statUpToDate"), value: upToDateSum, icon: "carbon:renew", accent: "info" as const },
    ];
  });

  // Strategy color mapping
  const strategyColorMap: Record<string, "info" | "warning"> = {
    RollingUpdate: "info",
    Recreate: "warning",
  };

  // Detail drawer state
  const showDetailDrawer = ref(false);
  const selectedDeployment = ref<DeploymentTableData | null>(null);

  // Table scroll detection for mobile
  const tableContainerRef = ref<HTMLElement | null>(null);
  const { isScrolledToEnd } = useTableScroll(tableContainerRef);

  function handleViewDetails(row: DeploymentTableData) {
    selectedDeployment.value = row;
    showDetailDrawer.value = true;
    // Reset inline logs when switching deployments
    inlineLogs.value = [];
    inlineLogsVisible.value = false;
    inlineLogsError.value = "";
    inlineLogsSearch.value = "";
    liveDeploymentEvents.value = [];
    loadDeploymentEvents(row.name, row.namespace);
  }

  // Navigate to logs filtered to THIS deployment.
  function viewDeploymentLogs() {
    if (!selectedDeployment.value) return;
    // Filter by `deployment` (→ resource.k8s.deployment.name → the structured
    // k8sDeploymentName LogQuery field), NOT `service`: pod logs carry the k8s
    // deployment name, while serviceName is the OTEL service.name (usually
    // different), so `service=<deploymentName>` matched ~0 rows. namespace +
    // cluster scope it exactly.
    const query: Record<string, string> = {
      deployment: selectedDeployment.value.name,
      namespace: selectedDeployment.value.namespace,
    };
    if (k8sStore.selectedClusterId) query.cluster = k8sStore.selectedClusterId;
    // Target by route NAME — path "/logs" hits a string redirect that strips query.
    router.push({ name: "Logs", query });
  }

  // ── Inline Logs ──────────────────────────────────────────────
  const inlineLogs = ref<PodLogLine[]>([]);
  const inlineLogsLoading = ref(false);
  const inlineLogsError = ref("");
  const inlineLogsSearch = ref("");
  const inlineLogsVisible = ref(false);

  async function loadInlineLogs() {
    const clusterId = k8sStore.selectedClusterId;
    if (!clusterId) return;

    inlineLogsVisible.value = true;
    inlineLogsLoading.value = true;
    inlineLogsError.value = "";
    inlineLogs.value = [];

    try {
      const result = await kubernetesApi.getClusterLogs(clusterId, {
        deployment: selectedDeployment.value?.name,
        namespace: selectedDeployment.value?.namespace,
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

  // Deployment events — live from backend or mock fallback
  const liveDeploymentEvents = ref<any[]>([]);

  async function loadDeploymentEvents(
    deploymentName: string,
    namespace: string,
  ) {
    if (config.useMock) return;
    const clusterId = k8sStore.selectedClusterId;
    if (!clusterId) return;
    try {
      const result = await kubernetesApi.getClusterLogs(clusterId, {
        namespace,
        deployment: deploymentName,
        limit: config.limitDataMax,
      });
      liveDeploymentEvents.value = result.logs.map((l) => {
        const match = l.logLine.match(
          /^\[(Normal|Warning)\]\s*(\S+\/\S+):\s*(\S+)\s*-\s*(.*)/,
        );
        const ts = new Date(l.timestamp).getTime();
        return {
          type: match?.[1] ?? "Normal",
          reason: match?.[3] ?? "",
          message: match?.[4] ?? l.logLine,
          firstSeen: ts,
          lastSeen: ts,
          source: match?.[2] ?? l.containerName ?? "",
          count: 1,
        };
      });
    } catch {
      liveDeploymentEvents.value = [];
    }
  }

  const deploymentEvents = computed(() => {
    if (!selectedDeployment.value) return [];
    // Live data from backend
    if (!config.useMock && liveDeploymentEvents.value.length > 0) {
      return [...liveDeploymentEvents.value].sort(
        (a, b) => b.lastSeen - a.lastSeen,
      );
    }
    // Mock fallback
    if (!config.useMock) return [];
    const now = Date.now();
    return [
      {
        type: "Normal",
        reason: "ScalingReplicaSet",
        message: `Scaled up replica set ${selectedDeployment.value.name}-7d8f9c5b6 to 3`,
        firstSeen: now - 300000,
        lastSeen: now - 300000,
        source: "deployment-controller",
        count: 1,
      },
      {
        type: "Normal",
        reason: "SuccessfulCreate",
        message: `Created pod: ${selectedDeployment.value.name}-7d8f9c5b6-k9x2m`,
        firstSeen: now - 290000,
        lastSeen: now - 290000,
        source: "replicaset-controller",
        count: 1,
      },
      {
        type: "Warning",
        reason: "FailedScheduling",
        message: "Insufficient memory on nodes",
        firstSeen: now - 600000,
        lastSeen: now - 600000,
        source: "default-scheduler",
        count: 3,
      },
    ].sort((a, b) => b.lastSeen - a.lastSeen);
  });

  // Detail drawer timeseries minigraphs
  const selectedDeploymentDesiredSeries = computed(() => {
    if (!selectedDeployment.value) return [];
    if (config.useMock) {
      const [, desired] = selectedDeployment.value.ready.split("/").map(Number);
      return [
        generateChartSeries("Desired", desired || 3, 0.5, mockTimeOpts.value),
      ];
    }
    return k8sStore.depDesiredReplicasTs.filter(
      (s) => s.name === selectedDeployment.value?.name,
    );
  });

  const selectedDeploymentAvailableSeries = computed(() => {
    if (!selectedDeployment.value) return [];
    if (config.useMock) {
      const [current] = selectedDeployment.value.ready.split("/").map(Number);
      return [
        generateChartSeries("Available", current || 2, 0.5, mockTimeOpts.value),
      ];
    }
    return k8sStore.depAvailableReplicasTs.filter(
      (s) => s.name === selectedDeployment.value?.name,
    );
  });

  const selectedDeploymentCpuSeries = computed(() => {
    if (!selectedDeployment.value) return [];
    if (config.useMock) {
      return [generateChartSeries("CPU", 120, 30, mockTimeOpts.value)];
    }
    // Filter pod CPU series where pod name starts with deployment name prefix
    const depName = selectedDeployment.value.name;
    return k8sStore.cpuByPod.filter((s) => s.name.startsWith(depName + "-"));
  });

  // Table columns with sorters and action
  const deploymentColumns = computed(() => [
    {
      title: t('monitoring.kubernetes.shared.colName'),
      subtitle: t('monitoring.kubernetes.shared.colNameSubResource'),
      key: "name",
      sorter: "default" as const,
      defaultSortOrder: "ascend",
      ellipsis: { tooltip: true },
      minWidth: 220,
    },
    {
      title: t('monitoring.kubernetes.shared.colNamespace'),
      subtitle: t('monitoring.kubernetes.shared.colNamespaceSub'),
      key: "namespace",
      sorter: "default" as const,
      ellipsis: { tooltip: true },
      width: 180,
    },
    {
      title: t('monitoring.kubernetes.shared.ready'),
      subtitle: t('monitoring.kubernetes.deployment.subReadyDesired'),
      key: "ready",
      sorter: "default" as const,
      align: "center",
      width: 110,
    },
    {
      title: t('monitoring.kubernetes.deployment.upToDate'),
      subtitle: t('monitoring.kubernetes.deployment.subUpdated'),
      key: "upToDate",
      align: "center",
      sorter: (a: DeploymentTableData, b: DeploymentTableData) =>
        a.upToDate - b.upToDate,
      width: 130,
    },
    {
      title: t('monitoring.kubernetes.shared.available'),
      subtitle: t('monitoring.kubernetes.deployment.subAvailRepl'),
      key: "available",
      align: "center",
      sorter: (a: DeploymentTableData, b: DeploymentTableData) =>
        a.available - b.available,
      width: 130,
    },
    {
      title: t('monitoring.kubernetes.deployment.strategy'),
      subtitle: t('monitoring.kubernetes.deployment.subRollout'),
      key: "strategy",
      width: 130,
      sorter: "default" as const,
      render(row: DeploymentTableData) {
        const color = strategyColorMap[row.strategy] || "info";
        return h(
          NTag,
          { type: color, size: "small", bordered: false },
          { default: () => row.strategy },
        );
      },
    },
    {
      title: t('monitoring.kubernetes.shared.colAge'),
      subtitle: t('monitoring.kubernetes.shared.colAgeSub'),
      key: "age",
      sorter: "default" as const,
      align: "right",
      width: 110,
    },
    {
      title: t('monitoring.kubernetes.deployment.images'),
      subtitle: t('monitoring.kubernetes.deployment.subContainerImg'),
      key: "images",
      ellipsis: { tooltip: true },
      width: 200,
    },
    {
      title: t('monitoring.kubernetes.shared.actionCol'),
      key: "action",
      width: 100,
      align: "center" as const,
      fixed: "right" as const,
      render(row: DeploymentTableData) {
        return h(TfoTableActions, {
          actions: [{ key: "view", icon: "magnify", label: t('monitoring.kubernetes.shared.viewDetails') }],
          onAction: () => handleViewDetails(row),
        });
      },
    },
  ]);

  // Section badge info
  const sectionInfo = computed(() => ({
    overview: { count: 5, label: t('monitoring.kubernetes.shared.metrics'), color: "primary" },
    replicas: { count: 4, label: t('monitoring.kubernetes.shared.charts'), color: "success" },
    list: {
      count: filteredTableData.value.length,
      label: t('monitoring.kubernetes.deployment.listUnit'),
      color: "info",
    },
  }));

  // Export functions
  function exportToCSV() {
    const headers = [
      "Name",
      "Namespace",
      "Ready",
      "Up-to-date",
      "Available",
      "Strategy",
      "Age",
      "Images",
    ];
    const rows = filteredTableData.value.map((dep) => [
      dep.name,
      dep.namespace,
      dep.ready,
      dep.upToDate.toString(),
      dep.available.toString(),
      dep.strategy,
      dep.age,
      dep.images,
    ]);
    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.join(",")),
    ].join("\n");
    downloadFile(csvContent, "deployments-list.csv", "text/csv");
  }

  function exportToJSON() {
    const jsonContent = JSON.stringify(
      filteredTableData.value.map(({ key, ...rest }) => rest),
      null,
      2,
    );
    downloadFile(jsonContent, "deployments-list.json", "application/json");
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
    appliedDeployments.value = [...selectedDeployments.value];
    resetPagination();
    if (!config.useMock) loadRealDeployments();
  }

  function resetFilters() {
    selectedNamespaces.value = [];
    selectedDeployments.value = [];
    appliedNamespaces.value = [];
    appliedDeployments.value = [];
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
    namespaceOptions,
    deploymentOptions,
    selectedProvider,
    selectedRegion,
    selectedCluster,
    selectedNamespaces,
    selectedDeployments,
    searchQuery,
    // stat panels (8 cards before filter)
    deploymentStatPanels,
    // sections data
    deploymentStats,
    deploymentTimeSeries,
    desiredReplicas,
    availableReplicas,
    unavailableReplicas,
    updatedReplicas,
    sectionInfo,
    // table
    deploymentColumns,
    filteredTableData,
    tableContainerRef,
    isScrolledToEnd,
    // detail drawer
    showDetailDrawer,
    selectedDeployment,
    strategyColorMap,
    selectedDeploymentDesiredSeries,
    selectedDeploymentAvailableSeries,
    selectedDeploymentCpuSeries,
    deploymentEvents,
    viewDeploymentLogs,
    // inline logs
    inlineLogs,
    inlineLogsLoading,
    inlineLogsError,
    inlineLogsSearch,
    inlineLogsVisible,
    filteredInlineLogs,
    loadInlineLogs,
    // actions
    exportToCSV,
    exportToJSON,
    refreshData,
    resetFilters,
  };
}

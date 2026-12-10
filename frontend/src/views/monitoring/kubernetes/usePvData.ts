/**
 * usePvData — composable owning all state, data fetching, timers, watchers,
 * lifecycle and handlers for the Kubernetes Persistent Volume page.
 *
 * Extracted verbatim from pv.vue to keep the page a thin orchestrator.
 * Behavior, data flow and store interactions are identical to the original.
 */
import { computed, ref, onMounted, onUnmounted, watch, h } from "vue";
import { useRouter } from "vue-router";
import { NTag } from "naive-ui";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import { formatAge } from "@/utils/format";
import { useResourceEvents } from "@/composables/useResourceEvents";
import { generateChartSeries, renderResourceValue } from "@/utils/telemetry";
import { useAppStore, useKubernetesStore } from "@/store";
import { generatePersistentVolumes } from "@/utils/telemetry";
import type { K8sPersistentVolume } from "@/utils/telemetry";
import { kubernetesApi } from "@/api/kubernetes";
import type { PodLogLine } from "@/api/kubernetes";
import { useTableScroll } from "@/composables/useTableScroll";
import { usePagination } from "@/composables/usePagination";
import config from "@/config";

// PV data interface for table
export interface PVTableData {
  key: string;
  name: string;
  capacity: string;
  accessModes: string;
  reclaimPolicy: string;
  status: string;
  claim: string;
  storageClass: string;
  age: string;
}

import { useI18n } from "vue-i18n";
export function usePvData() {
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

  // Live PV data
  const livePVs = ref<K8sPersistentVolume[]>([]);
  const livePVCStats = ref({ total: 0, bound: 0, pending: 0 });

  async function loadPVs() {
    if (config.useMock) return;
    const clusterId = k8sStore.selectedClusterId;
    if (!clusterId) return;
    try {
      [livePVs.value, livePVCStats.value] = await Promise.all([
        kubernetesApi.listPersistentVolumes(clusterId),
        kubernetesApi.fetchPVCStats(clusterId),
      ]);
      // Re-resolve the open drawer's selection from the fresh list by its stable
      // name so the panel updates in place instead of holding a stale row (and
      // never null it — that is what would close the drawer on refresh).
      if (selectedPV.value) {
        const fresh = pvTableData.value.find(
          (p) => p.name === selectedPV.value?.name,
        );
        if (fresh) selectedPV.value = fresh;
      }
    } catch {
      livePVs.value = [];
    }
  }

  // Initialize store on mount
  onMounted(async () => {
    await k8sStore.loadClusters();
    k8sStore.initializeSelection();
    await loadPVs();
  });

  // Reload when cluster selection changes
  watch(
    () => k8sStore.selectedClusterId,
    () => {
      selectedStorageClass.value = [];
      selectedPVs.value = [];
      appliedStorageClass.value = [];
      appliedPVs.value = [];
      resetPagination();
      loadPVs();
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
        // Keep an OPEN detail drawer alive across auto-refresh: skip the periodic
        // refresh entirely while the drawer is open so the selection is never
        // reset and the panel does not snap shut. Polling resumes on close.
        if (showDetailDrawer.value) return;
        k8sStore.fetchOverview();
        if (!config.useMock) loadPVs();
      }, appStore.refreshInterval);
    }
  }
  onMounted(() => startRefreshTimer());
  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });
  watch(() => appStore.refreshInterval, () => startRefreshTimer());

  // Pending filter state - local filters only
  const selectedStorageClass = ref<string[]>([]);
  const selectedPVs = ref<string[]>([]);
  const searchQuery = ref("");

  // Applied filter state (committed on Apply)
  const appliedStorageClass = ref<string[]>([]);
  const appliedPVs = ref<string[]>([]);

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

  // Dynamic storage class options — from livePVs in real mode
  const storageClassOptions = computed(() => {
    const pvs = config.useMock ? generatePersistentVolumes() : livePVs.value;
    const storageClasses = [
      ...new Set(pvs.map((pv) => pv.storageClass).filter(Boolean)),
    ].sort();
    return [
      { label: t('monitoring.kubernetes.shared.allStorageClasses'), value: "" },
      ...storageClasses.map((sc) => ({ label: sc, value: sc })),
    ];
  });

  // Dynamic PV options — from livePVs in real mode
  const pvOptions = computed(() => {
    let pvNames: string[] = [];
    if (config.useMock) {
      pvNames = generatePersistentVolumes()
        .map((pv) => pv.name)
        .sort();
    } else {
      pvNames = livePVs.value.map((pv) => pv.name).sort();
    }
    return [
      { label: t('monitoring.kubernetes.shared.allPVs'), value: "" },
      ...pvNames.map((name) => ({ label: name, value: name })),
    ];
  });

  // Filtered PVs base — charts + table share this
  const filteredLivePVsBase = computed<K8sPersistentVolume[]>(() => {
    const pvs = config.useMock ? generatePersistentVolumes() : livePVs.value;
    const sc = appliedStorageClass.value.filter((v) => v !== "");
    const names = appliedPVs.value.filter((v) => v !== "");
    if (!sc.length && !names.length) return pvs;
    return pvs.filter(
      (pv) =>
        (!sc.length || sc.includes(pv.storageClass)) &&
        (!names.length || names.includes(pv.name)),
    );
  });

  // PV stats — derived from filteredLivePVsBase; PVC stats from real API or mock
  const pvStats = computed(() => {
    const pvs = filteredLivePVsBase.value;
    const pvcStats = config.useMock
      ? { total: 0, bound: 0, pending: 0 }
      : livePVCStats.value;
    return {
      totalPV: pvs.length,
      bound: pvs.filter((p) => p.status === "Bound").length,
      available: pvs.filter((p) => p.status === "Available").length,
      released: pvs.filter((p) => p.status === "Released").length,
      failed: pvs.filter((p) => p.status === "Failed").length,
      totalPVC: pvcStats.total,
      pvcBound: pvcStats.bound,
      pvcPending: pvcStats.pending,
    };
  });

  // Capacity data — derived from filteredLivePVsBase
  const capacity = computed(() => {
    const pvs = filteredLivePVsBase.value;
    const total = pvs.reduce((acc, pv) => acc + parseCapacity(pv.capacity), 0);
    const used = pvs
      .filter((p) => p.status === "Bound")
      .reduce((acc, pv) => acc + parseCapacity(pv.capacity), 0);
    return {
      used,
      total: total || 1,
      percentage: total > 0 ? (used / total) * 100 : 0,
    };
  });

  // PV time series — derived from filteredLivePVsBase
  const pvTimeSeries = computed(() => {
    const { bound, available, released, failed } = pvStats.value;
    if (config.useMock) {
      return [
        generateChartSeries("Bound", bound, 2, mockTimeOpts.value),
        generateChartSeries("Available", available, 1, mockTimeOpts.value),
        generateChartSeries("Released", released, 1, mockTimeOpts.value),
        generateChartSeries("Failed", failed, 0.5, mockTimeOpts.value),
      ];
    }
    // Real: prefer CH time-series (accumulated gauge), fallback to PG snapshot as 2-point line
    if (k8sStore.pvPhaseTs.length > 0) return k8sStore.pvPhaseTs;
    if (bound === 0 && available === 0 && released === 0 && failed === 0)
      return [];
    const now = Date.now();
    const offset = 60_000;
    return [
      {
        name: "Bound",
        data: [
          [now - offset, bound],
          [now, bound],
        ] as [number, number][],
      },
      {
        name: "Available",
        data: [
          [now - offset, available],
          [now, available],
        ] as [number, number][],
      },
      {
        name: "Released",
        data: [
          [now - offset, released],
          [now, released],
        ] as [number, number][],
      },
      {
        name: "Failed",
        data: [
          [now - offset, failed],
          [now, failed],
        ] as [number, number][],
      },
    ].filter((s) => s.data[0][1] > 0);
  });

  // Storage data by class — derived from filteredLivePVsBase
  const storageByClass = computed(() => {
    const classMap: Record<string, number> = {};
    filteredLivePVsBase.value.forEach((pv) => {
      const sc = pv.storageClass || "unknown";
      classMap[sc] = (classMap[sc] ?? 0) + 1;
    });
    if (Object.keys(classMap).length === 0) return [];
    if (config.useMock) {
      return Object.entries(classMap).map(([name, count]) =>
        generateChartSeries(name, count, 1, mockTimeOpts.value),
      );
    }
    // Real: prefer CH time-series, fallback to PG snapshot as 2-point line
    if (k8sStore.pvStorageClassTs.length > 0) return k8sStore.pvStorageClassTs;
    const now = Date.now();
    const offset = 60_000;
    return Object.entries(classMap).map(([name, count]) => ({
      name,
      data: [
        [now - offset, count],
        [now, count],
      ] as [number, number][],
    }));
  });

  const capacityByClass = computed(() => {
    const classMap: Record<string, number> = {};
    filteredLivePVsBase.value.forEach((pv) => {
      const sc = pv.storageClass || "unknown";
      classMap[sc] = (classMap[sc] ?? 0) + parseCapacity(pv.capacity);
    });
    if (Object.keys(classMap).length === 0) return [];
    if (config.useMock) {
      return Object.entries(classMap).map(([name, cap]) =>
        generateChartSeries(name, cap, 20, mockTimeOpts.value),
      );
    }
    // Real: prefer CH time-series, fallback to PG snapshot as 2-point line
    if (k8sStore.pvCapacityByClassTs.length > 0)
      return k8sStore.pvCapacityByClassTs;
    const now = Date.now();
    const offset = 60_000;
    return Object.entries(classMap).map(([name, cap]) => ({
      name,
      data: [
        [now - offset, cap],
        [now, cap],
      ] as [number, number][],
    }));
  });

  const usageByNamespace = computed(() => {
    const nsMap: Record<string, number> = {};
    filteredLivePVsBase.value
      .filter((pv) => pv.status === "Bound" && pv.claim?.namespace)
      .forEach((pv) => {
        const ns = pv.claim!.namespace;
        nsMap[ns] = (nsMap[ns] ?? 0) + parseCapacity(pv.capacity);
      });
    if (Object.keys(nsMap).length === 0) return [];
    if (config.useMock) {
      return Object.entries(nsMap).map(([name, cap]) =>
        generateChartSeries(name, cap, 15, mockTimeOpts.value),
      );
    }
    // Real: prefer CH time-series, fallback to PG snapshot as 2-point line
    if (k8sStore.pvUsageByNsTs.length > 0) return k8sStore.pvUsageByNsTs;
    const now = Date.now();
    const offset = 60_000;
    return Object.entries(nsMap).map(([name, cap]) => ({
      name,
      data: [
        [now - offset, cap],
        [now, cap],
      ] as [number, number][],
    }));
  });

  const inodesMetrics = computed(() => {
    if (config.useMock) {
      return [generateChartSeries("Inodes Used", 12000, 800, mockTimeOpts.value)];
    }
    return k8sStore.pvInodesUsedByNsTs.length > 0
      ? k8sStore.pvInodesUsedByNsTs
      : [];
  });

  // Transform K8sPersistentVolume to table data
  function transformPVToTableData(
    pv: K8sPersistentVolume,
    index: number,
  ): PVTableData {
    return {
      key: String(index + 1),
      name: pv.name,
      capacity: pv.capacity,
      accessModes: pv.accessModes.join(", "),
      reclaimPolicy: pv.reclaimPolicy,
      status: pv.status,
      claim: pv.claim ? `${pv.claim.namespace}/${pv.claim.name}` : "-",
      storageClass: pv.storageClass,
      age: formatAge(pv.createdAt),
    };
  }

  // PV table data — uses filteredLivePVsBase so charts + table stay in sync
  const pvTableData = computed<PVTableData[]>(() =>
    filteredLivePVsBase.value.map((pv, index) =>
      transformPVToTableData(pv, index),
    ),
  );

  // Filtered table data — search only (filters already applied in filteredLivePVsBase)
  const filteredTableData = computed<PVTableData[]>(() => {
    if (!searchQuery.value.trim()) return pvTableData.value;
    const query = searchQuery.value.toLowerCase().trim();
    return pvTableData.value.filter(
      (pv) =>
        pv.name.toLowerCase().includes(query) ||
        pv.status.toLowerCase().includes(query) ||
        pv.storageClass.toLowerCase().includes(query) ||
        pv.claim.toLowerCase().includes(query) ||
        pv.reclaimPolicy.toLowerCase().includes(query),
    );
  });

  // Status color mapping
  const statusColorMap: Record<
    string,
    "success" | "info" | "warning" | "error"
  > = {
    Bound: "success",
    Available: "info",
    Released: "warning",
    Failed: "error",
  };

  // Reclaim policy color mapping
  const reclaimColorMap: Record<string, "success" | "warning" | "info"> = {
    Retain: "success",
    Delete: "warning",
    Recycle: "info",
  };

  // Detail drawer state
  const showDetailDrawer = ref(false);
  const selectedPV = ref<PVTableData | null>(null);

  // Table scroll detection for mobile
  const tableContainerRef = ref<HTMLElement | null>(null);
  const { isScrolledToEnd } = useTableScroll(tableContainerRef);

  // Live PV metrics from ClickHouse
  const livePVMetrics = ref<{
    capacityUsage: any[];
    inodesUsed: any[];
    availableBytes: any[];
    latestUsedBytes: number;
    latestCapacityBytes: number;
    usagePercent: number;
    latestInodesUsed: number;
    latestInodes: number;
  } | null>(null);

  async function loadPVMetrics(pvName: string) {
    if (config.useMock) return;
    const clusterId = k8sStore.selectedClusterId;
    if (!clusterId) return;
    try {
      livePVMetrics.value = await kubernetesApi.fetchPVMetrics(
        clusterId,
        pvName,
      );
    } catch {
      livePVMetrics.value = null;
    }
  }

  // Events for PV detail
  const {
    events: pvEvents,
    loading: pvEventsLoading,
    fetchK8sEvents: fetchPvEvents,
  } = useResourceEvents();

  function handleViewDetails(row: PVTableData) {
    selectedPV.value = row;
    showDetailDrawer.value = true;
    // Reset inline logs when switching PVs
    inlineLogs.value = [];
    inlineLogsVisible.value = false;
    inlineLogsError.value = "";
    inlineLogsSearch.value = "";
    loadPVMetrics(row.name);
    const clusterId = k8sStore.selectedClusterId;
    if (clusterId && !config.useMock) {
      fetchPvEvents(clusterId, { search: row.name });
    }
  }

  // Navigate to logs filtered to THIS PersistentVolume.
  function viewFullLogs() {
    if (!selectedPV.value) return;
    // There is no structured LogQuery field for a PV, and `search` is NOT a
    // recognized URL param (buildTfqlFromUrlParams silently dropped it, so the
    // PV filter was lost and Logs opened unfiltered). Use `body` → a full-text
    // match on the PV name in the log message (the PV name appears in
    // volume/mount log lines); cluster scopes it.
    const query: Record<string, string> = {
      body: selectedPV.value.name,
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
        search: selectedPV.value?.name,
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

  // Parse capacity string to Gi (e.g., "50Gi" → 50, "107374182400" bytes → 100)
  function parseCapacity(cap: string): number {
    if (!cap) return 0;
    // Suffixed: "100Gi", "2Ti", "500Mi"
    const suffixed = cap.match(/^(\d+(?:\.\d+)?)(Gi?|Ti?|Mi?)$/i);
    if (suffixed) {
      const value = parseFloat(suffixed[1]);
      const unit = suffixed[2].slice(0, 1).toUpperCase();
      if (unit === "T") return value * 1024;
      if (unit === "M") return value / 1024;
      return value; // G = Gi
    }
    // Raw bytes fallback (from agent before capacity format fix is re-synced)
    const bytes = parseInt(cap, 10);
    if (!isNaN(bytes) && bytes > 0) return bytes / 1024 ** 3;
    return 0;
  }

  // PV capacity usage series — live from ClickHouse or mock
  const selectedPVCapacitySeries = computed(() => {
    if (!selectedPV.value) return [];
    if (!config.useMock) {
      // Real: use ClickHouse time-series if available, otherwise empty
      return livePVMetrics.value?.capacityUsage?.length
        ? livePVMetrics.value.capacityUsage
        : [];
    }
    // Mock: generate simulated capacity usage
    const totalCapacity = parseCapacity(selectedPV.value.capacity);
    const usedPercent = 40 + Math.random() * 40;
    const usedCapacity = (totalCapacity * usedPercent) / 100;
    return [
      generateChartSeries(
        "Used",
        usedCapacity,
        usedCapacity * 0.08,
        mockTimeOpts.value,
      ),
      generateChartSeries("Total", totalCapacity, 0, mockTimeOpts.value),
    ];
  });

  // PV inodes used series — live from ClickHouse or mock
  const selectedPVInodesSeries = computed(() => {
    if (!selectedPV.value) return [];
    if (config.useMock) {
      return [
        generateChartSeries("Inodes Used", 12000, 800, mockTimeOpts.value),
      ];
    }
    // Real: ClickHouse inode metrics for selected PV
    return livePVMetrics.value?.inodesUsed?.length
      ? livePVMetrics.value.inodesUsed
      : [];
  });

  // PV available bytes series — live from ClickHouse or mock
  const selectedPVAvailableSeries = computed(() => {
    if (!selectedPV.value) return [];
    if (config.useMock) {
      const totalCapacity = parseCapacity(selectedPV.value.capacity);
      const availableGi = totalCapacity * 0.6;
      return [
        generateChartSeries(
          "Available",
          availableGi,
          availableGi * 0.05,
          mockTimeOpts.value,
        ),
      ];
    }
    // Real: ClickHouse available bytes for selected PV
    return livePVMetrics.value?.availableBytes?.length
      ? livePVMetrics.value.availableBytes
      : [];
  });

  // ── Mini Graph Display Values ───────────────────────────────────────────────
  const capacityDisplayValue = computed(() => {
    const series = selectedPVCapacitySeries.value;
    const usedSeries = series.find((s) => s.name === "Used");
    if (usedSeries?.data?.length) {
      const lastVal = usedSeries.data[usedSeries.data.length - 1][1];
      return `${lastVal.toFixed(1)} Gi`;
    }
    if (!config.useMock && livePVMetrics.value) {
      const usedGi = livePVMetrics.value.latestUsedBytes / 1024 ** 3;
      return `${usedGi.toFixed(1)} Gi`;
    }
    return selectedPV.value?.capacity || "0";
  });

  const inodesDisplayValue = computed(() => {
    if (!config.useMock && livePVMetrics.value) {
      const used = livePVMetrics.value.latestInodesUsed;
      const total = livePVMetrics.value.latestInodes;
      if (total > 0)
        return `${used.toLocaleString()} / ${total.toLocaleString()}`;
      if (used > 0) return used.toLocaleString();
    }
    const series = selectedPVInodesSeries.value;
    if (series.length === 0) return "—";
    const s = series[0];
    if (s?.data?.length > 0)
      return Math.round(s.data[s.data.length - 1][1]).toLocaleString();
    return "—";
  });

  const availableDisplayValue = computed(() => {
    const series = selectedPVAvailableSeries.value;
    if (series.length === 0) return "—";
    const s = series[0];
    if (s?.data?.length > 0) {
      const bytes = s.data[s.data.length - 1][1];
      const gi = bytes / 1024 ** 3;
      if (gi >= 1) return `${gi.toFixed(1)} Gi`;
      const mi = bytes / 1024 ** 2;
      return `${mi.toFixed(0)} Mi`;
    }
    return "—";
  });

  // Table columns with sorters and action
  const pvColumns = computed(() => [
    {
      title: t('monitoring.kubernetes.shared.colName'),
      subtitle: t('monitoring.kubernetes.pv.subVolIdentity'),
      key: "name",
      sorter: "default" as const,
      defaultSortOrder: "ascend",
      ellipsis: { tooltip: true },
      minWidth: 220,
    },
    {
      title: t('monitoring.kubernetes.pv.capacity'),
      subtitle: t('monitoring.kubernetes.pv.subStorageSize'),
      key: "capacity",
      sorter: "default" as const,
      width: 130,
      render(row: PVTableData) {
        return renderResourceValue(row.capacity);
      },
    },
    {
      title: t('monitoring.kubernetes.pv.accessShort'),
      subtitle: t('monitoring.kubernetes.pv.subAccessModes'),
      key: "accessModes",
      sorter: "default" as const,
      width: 130,
    },
    {
      title: t('monitoring.kubernetes.pv.reclaimShort'),
      subtitle: t('monitoring.kubernetes.pv.subReclaimPolicy'),
      key: "reclaimPolicy",
      width: 130,
      sorter: "default" as const,
      render(row: PVTableData) {
        const color = reclaimColorMap[row.reclaimPolicy] || "info";
        return h(
          NTag,
          { type: color, size: "small", bordered: false },
          { default: () => row.reclaimPolicy },
        );
      },
    },
    {
      title: t('monitoring.kubernetes.shared.colStatus'),
      subtitle: t('monitoring.kubernetes.shared.subLifecycle'),
      key: "status",
      width: 130,
      sorter: "default" as const,
      render(row: PVTableData) {
        const color = statusColorMap[row.status] || "info";
        return h(
          NTag,
          { type: color, size: "small", bordered: false },
          { default: () => row.status },
        );
      },
    },
    {
      title: t('monitoring.kubernetes.pv.claim'),
      subtitle: t('monitoring.kubernetes.pv.subBoundClaim'),
      key: "claim",
      sorter: "default" as const,
      ellipsis: { tooltip: true },
      width: 180,
    },
    {
      title: t('monitoring.kubernetes.shared.storageClass'),
      subtitle: t('monitoring.kubernetes.pv.subProvisioner'),
      key: "storageClass",
      sorter: "default" as const,
      width: 150,
    },
    {
      title: t('monitoring.kubernetes.shared.colAge'),
      subtitle: t('monitoring.kubernetes.shared.colAgeSub'),
      key: "age",
      sorter: "default" as const,
      width: 110,
    },
    {
      title: t('monitoring.kubernetes.shared.actionCol'),
      key: "action",
      width: 100,
      align: "center" as const,
      fixed: "right" as const,
      render(row: PVTableData) {
        return h(TfoTableActions, {
          actions: [{ key: "view", icon: "magnify", label: t('monitoring.kubernetes.shared.viewDetails') }],
          onAction: () => handleViewDetails(row),
        });
      },
    },
  ]);

  // Section badge info
  const sectionInfo = computed(() => ({
    overview: { count: 8, label: t('monitoring.kubernetes.shared.metrics'), color: "primary" },
    storage: { count: 4, label: t('monitoring.kubernetes.shared.charts'), color: "success" },
    list: {
      count: filteredTableData.value.length,
      label: t('monitoring.kubernetes.pv.listUnit'),
      color: "info",
    },
  }));

  // Export functions
  function exportToCSV() {
    const headers = [
      "Name",
      "Capacity",
      "Access Modes",
      "Reclaim Policy",
      "Status",
      "Claim",
      "Storage Class",
      "Age",
    ];
    const rows = filteredTableData.value.map((pv) => [
      pv.name,
      pv.capacity,
      pv.accessModes,
      pv.reclaimPolicy,
      pv.status,
      pv.claim,
      pv.storageClass,
      pv.age,
    ]);
    const csvContent = [
      headers.join(","),
      ...rows.map((row) => row.join(",")),
    ].join("\n");
    downloadFile(csvContent, "persistent-volumes-list.csv", "text/csv");
  }

  function exportToJSON() {
    const jsonContent = JSON.stringify(
      filteredTableData.value.map(({ key, ...rest }) => rest),
      null,
      2,
    );
    downloadFile(
      jsonContent,
      "persistent-volumes-list.json",
      "application/json",
    );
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
    appliedStorageClass.value = [...selectedStorageClass.value];
    appliedPVs.value = [...selectedPVs.value];
    resetPagination();
    if (!config.useMock) loadPVs();
  }

  function resetFilters() {
    selectedStorageClass.value = [];
    selectedPVs.value = [];
    appliedStorageClass.value = [];
    appliedPVs.value = [];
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
    storageClassOptions,
    pvOptions,
    selectedProvider,
    selectedRegion,
    selectedCluster,
    selectedStorageClass,
    selectedPVs,
    searchQuery,
    // sections data
    pvStats,
    capacity,
    pvTimeSeries,
    storageByClass,
    capacityByClass,
    usageByNamespace,
    inodesMetrics,
    sectionInfo,
    // table
    pvColumns,
    filteredTableData,
    tableContainerRef,
    isScrolledToEnd,
    // detail drawer
    showDetailDrawer,
    selectedPV,
    statusColorMap,
    reclaimColorMap,
    capacityDisplayValue,
    inodesDisplayValue,
    availableDisplayValue,
    selectedPVCapacitySeries,
    selectedPVInodesSeries,
    selectedPVAvailableSeries,
    pvEvents,
    pvEventsLoading,
    viewFullLogs,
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

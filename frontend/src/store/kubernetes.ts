/**
 * Kubernetes store
 */

import { defineStore } from "pinia";
import { ref, computed, watch } from "vue";
import { kubernetesApi } from "@/api/kubernetes";
import type {
  K8sOverviewResponse,
  K8sFilterOptions,
  K8sClusterDto,
} from "@/api/kubernetes";
import type {
  K8sOverviewData,
  TimeSeriesData,
  K8sStatCard,
} from "@/composables/useKubernetesData";
import { useAppStore } from "@/store/app";
import config from "@/config";

export const useKubernetesStore = defineStore("kubernetes", () => {
  // Region/Cluster Selection State (Primary Filters)
  const selectedRegionId = ref<string>("");
  const selectedClusterId = ref<string>("");

  // Additional Filters State
  const selectedProvider = ref<string>("");
  const selectedNode = ref<string>("");
  const selectedNamespace = ref<string>("");
  const selectedPod = ref<string>("");
  const selectedDeployment = ref<string>("");
  const selectedPV = ref<string>("");

  // State
  const overviewData = ref<K8sOverviewData | null>(null);
  const statCards = ref<K8sStatCard[]>([]);
  const cpuUsagePercentages = ref<{
    real: number;
    requests: number;
    limits: number;
  } | null>(null);
  const ramUsagePercentages = ref<{
    real: number;
    requests: number;
    limits: number;
  } | null>(null);
  const resourceCountTimeSeries = ref<TimeSeriesData[]>([]);
  const clusterCpuUtilization = ref<TimeSeriesData[]>([]);
  const clusterMemoryUtilization = ref<TimeSeriesData[]>([]);
  const cpuByNamespace = ref<TimeSeriesData[]>([]);
  const memoryByNamespace = ref<TimeSeriesData[]>([]);
  const cpuByInstance = ref<TimeSeriesData[]>([]);
  const memoryByInstance = ref<TimeSeriesData[]>([]);
  const cpuThrottledByNamespace = ref<TimeSeriesData[]>([]);
  const cpuThrottledByInstance = ref<TimeSeriesData[]>([]);
  const podsQoSData = ref<TimeSeriesData[]>([]);
  const podsStatusReason = ref<TimeSeriesData[]>([]);
  const oomEventsByNamespace = ref<TimeSeriesData[]>([]);
  const containerRestarts = ref<TimeSeriesData[]>([]);
  const networkByDevice = ref<TimeSeriesData[]>([]);
  const networkPacketsDropped = ref<TimeSeriesData[]>([]);
  const networkByNamespace = ref<TimeSeriesData[]>([]);
  const networkRxByNamespace = ref<TimeSeriesData[]>([]);
  const networkTxByNamespace = ref<TimeSeriesData[]>([]);
  const networkByInstance = ref<TimeSeriesData[]>([]);
  const networkByInstanceK8sProd = ref<TimeSeriesData[]>([]);
  // HPA / PDB
  const hpaTimeSeries = ref<TimeSeriesData[]>([]);
  const hpaMinMaxTimeSeries = ref<TimeSeriesData[]>([]);
  const hpaConditionTimeSeries = ref<TimeSeriesData[]>([]);
  const hpaTotalCount = ref<number>(0);
  const pdbTimeSeries = ref<TimeSeriesData[]>([]);
  const pdbTotalDisruptionsAllowed = ref<number>(0);
  // Memory working set
  const memoryWorkingSetByPod = ref<TimeSeriesData[]>([]);
  // Per-pod granularity (pods view)
  const cpuByPod = ref<TimeSeriesData[]>([]);
  const memoryByPod = ref<TimeSeriesData[]>([]);
  const cpuThrottledByPod = ref<TimeSeriesData[]>([]);
  const oomKilledByPod = ref<TimeSeriesData[]>([]);
  // Per-node dedicated metrics (from /clusters/:id/metrics/nodes)
  const diskByNode = ref<TimeSeriesData[]>([]);
  const networkByNode = ref<TimeSeriesData[]>([]);
  const nodeMetricsCpu = ref<TimeSeriesData[]>([]);
  const nodeMetricsMemory = ref<TimeSeriesData[]>([]);
  // Node conditions from ClickHouse
  const nodeCondDiskPressure = ref<TimeSeriesData[]>([]);
  const nodeCondMemPressure = ref<TimeSeriesData[]>([]);
  const nodeCondPidPressure = ref<TimeSeriesData[]>([]);
  const nodeCondNetUnavailable = ref<TimeSeriesData[]>([]);
  // Namespace workload gauge time-series (from CH recording)
  const nsPodCountTs = ref<TimeSeriesData[]>([]);
  const nsDeployCountTs = ref<TimeSeriesData[]>([]);
  // Deployment replica gauge time-series (from CH recording)
  const nsServiceCountTs = ref<TimeSeriesData[]>([]);
  const nsIngressCountTs = ref<TimeSeriesData[]>([]);
  const depDesiredReplicasTs = ref<TimeSeriesData[]>([]);
  const depAvailableReplicasTs = ref<TimeSeriesData[]>([]);
  const depUnavailableReplicasTs = ref<TimeSeriesData[]>([]);
  const depUpdatedReplicasTs = ref<TimeSeriesData[]>([]);
  // PV gauge time-series (from CH recording)
  const pvPhaseTs = ref<TimeSeriesData[]>([]);
  const pvStorageClassTs = ref<TimeSeriesData[]>([]);
  const pvCapacityByClassTs = ref<TimeSeriesData[]>([]);
  const pvUsageByNsTs = ref<TimeSeriesData[]>([]);
  const pvInodesUsedByNsTs = ref<TimeSeriesData[]>([]);

  const namespaces = ref<string[]>([]);
  const nodes = ref<string[]>([]);
  const loading = ref(false);
  const nodeMetricsLoading = ref(false);
  const error = ref<string | null>(null);
  const lastFetchTime = ref<number | null>(null);
  // Live mode: clusters loaded from backend
  const liveClusters = ref<K8sClusterDto[]>([]);

  // ── Global interval derived from the app store's time range ──────────────
  // Maps time range duration → ClickHouse MV interval key.
  // The key selects both the MV to query and the INTERVAL expression:
  //   5m  → kubernetes_metrics_1m  + INTERVAL 5 MINUTE
  //   15m → kubernetes_metrics_1m  + INTERVAL 15 MINUTE
  //   30m → kubernetes_metrics_1m  + INTERVAL 30 MINUTE
  //   1h  → kubernetes_metrics_1m  + INTERVAL 1 HOUR      (default)
  //   3h  → kubernetes_metrics_5m  + INTERVAL 3 HOUR
  //   6h  → kubernetes_metrics_1h  + INTERVAL 6 HOUR
  //   12h → kubernetes_metrics_1h  + INTERVAL 12 HOUR
  //   24h → kubernetes_metrics_6h  + INTERVAL 24 HOUR
  //   2d  → kubernetes_metrics_1d  + INTERVAL 2 DAY
  //   7d  → kubernetes_metrics_1d  + INTERVAL 7 DAY
  //   14d → kubernetes_metrics_1d  + INTERVAL 14 DAY
  //   30d → kubernetes_metrics_1d  + INTERVAL 30 DAY
  //   90d → kubernetes_metrics_1d  + INTERVAL 90 DAY
  const appStore = useAppStore();
  const currentInterval = computed<string>(() => {
    const diffMs =
      appStore.globalTimeRange.end - appStore.globalTimeRange.start;
    const diffMin = diffMs / 60_000;
    if (diffMin <= 5) return "5m";
    if (diffMin <= 15) return "15m";
    if (diffMin <= 30) return "30m";
    if (diffMin <= 60) return "1h";
    if (diffMin <= 180) return "3h";
    if (diffMin <= 720) return "6h";
    if (diffMin <= 1440) return "12h";
    if (diffMin <= 2880) return "24h";
    if (diffMin <= 10080) return "7d";
    if (diffMin <= 20160) return "14d";
    if (diffMin <= 43200) return "30d";
    return "90d";
  });

  // Getters
  const hasData = computed(() => overviewData.value !== null);

  const nodeCount = computed(() => overviewData.value?.nodes ?? 0);
  const namespaceCount = computed(() => overviewData.value?.namespaces ?? 0);
  const runningPodsCount = computed(() => overviewData.value?.runningPods ?? 0);

  // Live-mode resource lists for filter dropdowns
  const liveNodes = ref<string[]>([]);
  const liveNamespaces = ref<string[]>([]);
  const liveDeployments = ref<string[]>([]);
  const livePods = ref<string[]>([]);
  const livePVs = ref<string[]>([]);

  // Filter Options (computed based on current selection)
  const filterOptions = computed<K8sFilterOptions>(() => {
    if (!config.useMock) {
      // Live mode: build filter options from loaded clusters + resource lists
      const uniqueProviders = [
        ...new Set(liveClusters.value.map((c) => c.provider).filter(Boolean)),
      ];
      const uniqueRegions = [
        ...new Set(liveClusters.value.map((c) => c.region).filter(Boolean)),
      ];
      const filteredClusters = selectedRegionId.value
        ? liveClusters.value.filter((c) => c.region === selectedRegionId.value)
        : liveClusters.value;
      return {
        providers: uniqueProviders.map((p) => ({
          label: p!.toUpperCase(),
          value: p!,
        })),
        regions: uniqueRegions.map((r) => ({ label: r!, value: r! })),
        clusters: filteredClusters.map((c) => ({
          label: c.displayName || c.name,
          value: c.id,
        })),
        nodes: liveNodes.value.map((n) => ({ label: n, value: n })),
        namespaces: liveNamespaces.value.map((n) => ({ label: n, value: n })),
        deployments: liveDeployments.value.map((d) => ({ label: d, value: d })),
        pods: livePods.value.map((p) => ({ label: p, value: p })),
        pvs: livePVs.value.map((p) => ({ label: p, value: p })),
      };
    }
    return kubernetesApi.getFilterOptions(selectedClusterId.value);
  });

  // Active filters summary
  const activeFilters = computed(() => {
    const filters: { key: string; label: string; value: string }[] = [];
    if (selectedProvider.value)
      filters.push({
        key: "provider",
        label: "Provider",
        value: selectedProvider.value.toUpperCase(),
      });
    if (selectedRegionId.value)
      filters.push({
        key: "region",
        label: "Region",
        value: selectedRegionId.value,
      });
    if (selectedClusterId.value)
      filters.push({
        key: "cluster",
        label: "Cluster",
        value: selectedClusterId.value,
      });
    if (selectedNode.value)
      filters.push({ key: "node", label: "Node", value: selectedNode.value });
    if (selectedNamespace.value)
      filters.push({
        key: "namespace",
        label: "Namespace",
        value: selectedNamespace.value,
      });
    if (selectedDeployment.value)
      filters.push({
        key: "deployment",
        label: "Deployment",
        value: selectedDeployment.value,
      });
    if (selectedPod.value)
      filters.push({ key: "pod", label: "Pod", value: selectedPod.value });
    if (selectedPV.value)
      filters.push({ key: "pv", label: "PV", value: selectedPV.value });
    return filters;
  });

  const hasActiveFilters = computed(() => activeFilters.value.length > 0);

  // Actions
  async function fetchOverview(id?: string) {
    try {
      loading.value = true;
      error.value = null;

      // Build active filter params for the backend
      const filters: { namespace?: string; node?: string } = {};
      if (selectedNamespace.value) filters.namespace = selectedNamespace.value;
      if (selectedNode.value) filters.node = selectedNode.value;

      const data: K8sOverviewResponse = await kubernetesApi.getOverview(
        id || selectedClusterId.value || undefined,
        currentInterval.value,
        Object.keys(filters).length > 0 ? filters : undefined,
      );

      overviewData.value = data.overview;
      statCards.value = data.statCards;
      cpuUsagePercentages.value = data.cpuUsagePercentages;
      ramUsagePercentages.value = data.ramUsagePercentages;
      resourceCountTimeSeries.value = data.resourceCountTimeSeries;
      clusterCpuUtilization.value = data.clusterCpuUtilization;
      clusterMemoryUtilization.value = data.clusterMemoryUtilization;
      cpuByNamespace.value = data.cpuByNamespace;
      memoryByNamespace.value = data.memoryByNamespace;
      cpuByInstance.value = data.cpuByInstance;
      memoryByInstance.value = data.memoryByInstance;
      cpuThrottledByNamespace.value = data.cpuThrottledByNamespace ?? [];
      cpuThrottledByInstance.value = data.cpuThrottledByInstance ?? [];
      podsQoSData.value = data.podsQoSData;
      podsStatusReason.value = data.podsStatusReason;
      oomEventsByNamespace.value = data.oomEventsByNamespace ?? [];
      containerRestarts.value = data.containerRestarts;
      networkByDevice.value = data.networkByDevice;
      networkPacketsDropped.value = data.networkPacketsDropped;
      networkByNamespace.value = data.networkByNamespace;
      networkRxByNamespace.value = data.networkRxByNamespace ?? [];
      networkTxByNamespace.value = data.networkTxByNamespace ?? [];
      networkByInstance.value = data.networkByInstance;
      networkByInstanceK8sProd.value = data.networkByInstanceK8sProd ?? [];
      hpaTimeSeries.value = data.hpaTimeSeries ?? [];
      hpaMinMaxTimeSeries.value = data.hpaMinMaxTimeSeries ?? [];
      hpaConditionTimeSeries.value = data.hpaConditionTimeSeries ?? [];
      hpaTotalCount.value = data.hpaTotalCount ?? 0;
      pdbTimeSeries.value = data.pdbTimeSeries ?? [];
      pdbTotalDisruptionsAllowed.value = data.pdbTotalDisruptionsAllowed ?? 0;
      memoryWorkingSetByPod.value = data.memoryWorkingSetByPod ?? [];
      cpuByPod.value = data.cpuByPod ?? [];
      memoryByPod.value = data.memoryByPod ?? [];
      cpuThrottledByPod.value = data.cpuThrottledByPod ?? [];
      oomKilledByPod.value = data.oomKilledByPod ?? [];
      nodeCondDiskPressure.value = data.nodeConditionDiskPressure ?? [];
      nodeCondMemPressure.value = data.nodeConditionMemoryPressure ?? [];
      nodeCondPidPressure.value = data.nodeConditionPidPressure ?? [];
      nodeCondNetUnavailable.value = data.nodeConditionNetworkUnavailable ?? [];
      diskByNode.value = data.diskByNode ?? [];
      networkByNode.value = data.networkByNode ?? [];
      // Namespace workload gauges
      nsPodCountTs.value = data.podsByNamespace ?? [];
      nsDeployCountTs.value = data.deploymentsByNamespace ?? [];
      nsServiceCountTs.value = data.servicesByNamespace ?? [];
      nsIngressCountTs.value = data.ingressByNamespace ?? [];
      // Deployment replica gauges
      depDesiredReplicasTs.value = data.deploymentDesiredReplicas ?? [];
      depAvailableReplicasTs.value = data.deploymentAvailableReplicas ?? [];
      depUnavailableReplicasTs.value = data.deploymentUnavailableReplicas ?? [];
      depUpdatedReplicasTs.value = data.deploymentUpdatedReplicas ?? [];
      // PV gauges
      pvPhaseTs.value = data.pvPhaseTimeSeries ?? [];
      pvStorageClassTs.value = data.pvStorageClassTimeSeries ?? [];
      pvCapacityByClassTs.value = data.pvCapacityByClassTimeSeries ?? [];
      pvUsageByNsTs.value = data.pvUsageByNamespaceTimeSeries ?? [];
      pvInodesUsedByNsTs.value = data.pvInodesUsedByNsTimeSeries ?? [];
      lastFetchTime.value = Date.now();
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch Kubernetes overview";
    } finally {
      loading.value = false;
    }
  }

  async function fetchNamespaces() {
    if (!selectedClusterId.value) return;
    try {
      namespaces.value = await kubernetesApi.getNamespaces(
        selectedClusterId.value,
      );
      liveNamespaces.value = namespaces.value;
    } catch (e) {
      console.error("Failed to fetch namespaces:", e);
    }
  }

  async function fetchNodes() {
    try {
      nodes.value = await kubernetesApi.getNodes();
      liveNodes.value = nodes.value;
    } catch (e) {
      console.error("Failed to fetch nodes:", e);
    }
  }

  /**
   * Load filter resource lists (namespaces, nodes, deployments, pods, PVs)
   * for the currently selected cluster. Called after cluster selection changes.
   */
  async function loadFilterResources(clusterId?: string) {
    const id = clusterId || selectedClusterId.value;
    if (!id || config.useMock) return;
    try {
      // Fetch namespace names for filter dropdowns
      const nsNames = await kubernetesApi.getNamespaces(id);
      liveNamespaces.value = nsNames;
      namespaces.value = nsNames;

      // Fetch node, deployment, pod, PV names via their list endpoints
      const [nodeResult, deployResult, podResult, pvResult] = await Promise.all([
        kubernetesApi.fetchNodes(id).catch(() => []),
        kubernetesApi.fetchDeployments(id).catch(() => []),
        kubernetesApi.fetchPods(id).catch(() => []),
        kubernetesApi.listPersistentVolumes(id).catch(() => []),
      ]);
      const nodeNames = nodeResult.map((n: any) => n.name ?? "").filter(Boolean);
      const deployNames = deployResult.map((d: any) => d.name ?? "").filter(Boolean);
      const podNames = podResult.map((p: any) => p.name ?? "").filter(Boolean);
      liveNodes.value = nodeNames;
      nodes.value = nodeNames;
      liveDeployments.value = deployNames;
      livePods.value = podNames;
      livePVs.value = pvResult.map((pv: any) => pv.name).filter(Boolean);
    } catch (e) {
      console.error("[K8sStore] loadFilterResources failed:", e);
    }
  }

  /**
   * Fetch per-node CPU%, Memory%, Disk, Network time-series from
   * the dedicated ClickHouse MV endpoint.
   * Uses `currentInterval` derived from the global time range picker.
   */
  async function fetchNodeMetrics(clusterId?: string) {
    const id = clusterId || selectedClusterId.value;
    if (!id || config.useMock) return;
    nodeMetricsLoading.value = true;
    try {
      const data = await kubernetesApi.fetchNodeMetrics(
        id,
        currentInterval.value,
      );
      nodeMetricsCpu.value = data.cpuByNode;
      nodeMetricsMemory.value = data.memoryByNode;
      diskByNode.value = data.diskByNode;
      networkByNode.value = data.networkByNode;
    } catch (e) {
      console.error("[K8sStore] fetchNodeMetrics failed:", e);
    } finally {
      nodeMetricsLoading.value = false;
    }
  }

  // Auto-refetch when global time range changes (works in both mock and real modes)
  watch(currentInterval, () => {
    if (selectedClusterId.value) {
      fetchOverview(selectedClusterId.value);
      fetchNodeMetrics(selectedClusterId.value);
    }
  });

  function refreshData() {
    kubernetesApi.refreshMockData();
    fetchOverview(selectedClusterId.value || undefined);
  }

  // Get available regions
  function getRegions() {
    if (!config.useMock) {
      const uniqueRegions = [
        ...new Set(liveClusters.value.map((c) => c.region).filter(Boolean)),
      ];
      return uniqueRegions.map((r) => ({ id: r!, name: r!, displayName: r! }));
    }
    return kubernetesApi.getRegions();
  }

  // Get available clusters for current region
  function getClusters() {
    if (!config.useMock) {
      const filtered = selectedRegionId.value
        ? liveClusters.value.filter((c) => c.region === selectedRegionId.value)
        : liveClusters.value;
      return filtered.map((c) => ({
        id: c.id,
        name: c.name,
        displayName: c.displayName || c.name,
      }));
    }
    return kubernetesApi.getClusters();
  }

  // Set selected region and refresh data
  function setRegion(regionId: string) {
    selectedRegionId.value = regionId;
    if (regionId) {
      if (config.useMock) {
        kubernetesApi.setRegion(regionId);
        const clusters = kubernetesApi.getClusters();
        if (clusters.length > 0) {
          selectedClusterId.value = clusters[0].id;
          kubernetesApi.setCluster(clusters[0].id);
        }
      } else {
        // Live mode: pick first cluster in selected region
        const regionClusters = liveClusters.value.filter(
          (c) => c.region === regionId,
        );
        if (regionClusters.length > 0) {
          selectedClusterId.value = regionClusters[0].id;
        }
      }
    }
    fetchOverview();
  }

  // Set selected cluster and refresh data
  function setCluster(clusterId: string) {
    selectedClusterId.value = clusterId;
    if (config.useMock && clusterId) {
      kubernetesApi.setCluster(clusterId);
    }
    fetchOverview();
    if (!config.useMock && clusterId) {
      loadFilterResources(clusterId);
    }
  }

  // Load clusters from backend (live mode only)
  async function loadClusters() {
    if (config.useMock) {
      // Mock mode: ensure a cluster is selected so cluster-scoped surfaces
      // (Topology Explorer, Traffic, Resource/Service-Traffic maps) have a
      // cluster to query — otherwise their `load()` early-returns on an empty
      // clusterId and the node graph renders blank.
      if (!selectedClusterId.value) {
        const mock = kubernetesApi.getClusters();
        selectedClusterId.value =
          kubernetesApi.getSelectedClusterId() || mock[0]?.id || "";
        if (selectedClusterId.value) kubernetesApi.setCluster(selectedClusterId.value);
      }
      return;
    }
    try {
      const result = await kubernetesApi.listClusters({ limit: 1000 });
      // Normalize snake_case SQL rows → camelCase K8sClusterDto
      const clusterList: any[] = (result as any).clusters ?? result.data ?? [];
      liveClusters.value = clusterList.map((c: any) => ({
        id: c.id,
        name: c.name,
        displayName: c.displayName ?? c.display_name ?? c.name,
        provider: c.provider,
        region: c.region,
        apiServerUrl: c.apiServerUrl ?? c.api_server_url,
        version: c.version,
        status: c.status,
        nodeCount: c.nodeCount ?? c.node_count ?? 0,
        podCount: c.podCount ?? c.pod_count ?? 0,
        namespaceCount: c.namespaceCount ?? c.namespace_count ?? 0,
        organizationId: c.organizationId ?? c.organization_id ?? "",
        createdAt: c.createdAt ?? c.created_at ?? "",
        updatedAt: c.updatedAt ?? c.updated_at ?? "",
        labels: c.labels ?? {},
      }));
      // Auto-select first cluster if none selected — or if the current
      // selection is STALE (cluster re-registration replaces the UUID; the
      // old id then silently returns empty metrics for every chart).
      // 2026-08-31: agent re-registration after the 1.36 node replacement
      // changed the cluster id and every K8s chart went blank.
      const stillExists =
        selectedClusterId.value &&
        liveClusters.value.some((c) => c.id === selectedClusterId.value);
      if ((!selectedClusterId.value || !stillExists) && liveClusters.value.length > 0) {
        if (selectedClusterId.value && !stillExists) {
          console.warn(
            "[K8sStore] selected cluster no longer exists — resetting to first available cluster",
          );
        }
        selectedClusterId.value = liveClusters.value[0].id;
        if (liveClusters.value[0].region) {
          selectedRegionId.value = liveClusters.value[0].region;
        }
      }
      // Load filter resources for the selected cluster
      if (selectedClusterId.value) {
        loadFilterResources(selectedClusterId.value);
      }
    } catch (err) {
      console.error("[K8sStore] loadClusters failed:", err);
      liveClusters.value = [];
    }
  }

  // Initialize selection state from API
  function initializeSelection() {
    if (config.useMock) {
      selectedRegionId.value = kubernetesApi.getSelectedRegionId();
      selectedClusterId.value = kubernetesApi.getSelectedClusterId();
    }
    // Live mode selection is handled by loadClusters()
  }

  // Set additional filter values
  function setProvider(provider: string) {
    selectedProvider.value = provider;
    if (provider) {
      if (config.useMock) {
        const clusters = kubernetesApi.getClustersByProvider(provider);
        if (clusters.length > 0) setCluster(clusters[0].value);
      } else {
        const providerClusters = liveClusters.value.filter(
          (c) => c.provider === provider,
        );
        if (providerClusters.length > 0) setCluster(providerClusters[0].id);
      }
    }
  }

  function setNode(node: string) {
    selectedNode.value = node;
  }

  function setNamespace(namespace: string) {
    selectedNamespace.value = namespace;
  }

  function setPod(pod: string) {
    selectedPod.value = pod;
  }

  function setDeployment(deployment: string) {
    selectedDeployment.value = deployment;
  }

  function setPV(pv: string) {
    selectedPV.value = pv;
  }

  // Clear all additional filters (keeps region/cluster)
  function clearAdditionalFilters() {
    selectedProvider.value = "";
    selectedNode.value = "";
    selectedNamespace.value = "";
    selectedPod.value = "";
    selectedDeployment.value = "";
    selectedPV.value = "";
  }

  // Reset ALL filters to empty (no provider/region/cluster pre-selected)
  function resetAllFilters() {
    selectedProvider.value = "";
    selectedRegionId.value = "";
    selectedClusterId.value = "";
    selectedNode.value = "";
    selectedNamespace.value = "";
    selectedPod.value = "";
    selectedDeployment.value = "";
    selectedPV.value = "";
  }

  // Clear specific filter
  function clearFilter(key: string) {
    switch (key) {
      case "provider":
        selectedProvider.value = "";
        break;
      case "region":
        selectedRegionId.value = "";
        break;
      case "cluster":
        selectedClusterId.value = "";
        break;
      case "node":
        selectedNode.value = "";
        break;
      case "namespace":
        selectedNamespace.value = "";
        break;
      case "deployment":
        selectedDeployment.value = "";
        break;
      case "pod":
        selectedPod.value = "";
        break;
      case "pv":
        selectedPV.value = "";
        break;
    }
  }

  function clearData() {
    overviewData.value = null;
    statCards.value = [];
    cpuUsagePercentages.value = null;
    ramUsagePercentages.value = null;
    resourceCountTimeSeries.value = [];
    clusterCpuUtilization.value = [];
    clusterMemoryUtilization.value = [];
    cpuByNamespace.value = [];
    memoryByNamespace.value = [];
    cpuByInstance.value = [];
    memoryByInstance.value = [];
    cpuThrottledByNamespace.value = [];
    cpuThrottledByInstance.value = [];
    podsQoSData.value = [];
    podsStatusReason.value = [];
    oomEventsByNamespace.value = [];
    containerRestarts.value = [];
    networkByDevice.value = [];
    networkPacketsDropped.value = [];
    networkByNamespace.value = [];
    networkRxByNamespace.value = [];
    networkTxByNamespace.value = [];
    networkByInstance.value = [];
    networkByInstanceK8sProd.value = [];
    hpaTimeSeries.value = [];
    hpaMinMaxTimeSeries.value = [];
    hpaConditionTimeSeries.value = [];
    hpaTotalCount.value = 0;
    pdbTimeSeries.value = [];
    pdbTotalDisruptionsAllowed.value = 0;
    memoryWorkingSetByPod.value = [];
    cpuByPod.value = [];
    memoryByPod.value = [];
    cpuThrottledByPod.value = [];
    oomKilledByPod.value = [];
    diskByNode.value = [];
    networkByNode.value = [];
    nodeCondDiskPressure.value = [];
    nodeCondMemPressure.value = [];
    nodeCondPidPressure.value = [];
    nodeCondNetUnavailable.value = [];
    nodeMetricsCpu.value = [];
    nodeMetricsMemory.value = [];
    nsPodCountTs.value = [];
    nsDeployCountTs.value = [];
    nsServiceCountTs.value = [];
    nsIngressCountTs.value = [];
    depDesiredReplicasTs.value = [];
    depAvailableReplicasTs.value = [];
    depUnavailableReplicasTs.value = [];
    depUpdatedReplicasTs.value = [];
    pvPhaseTs.value = [];
    pvStorageClassTs.value = [];
    pvCapacityByClassTs.value = [];
    pvUsageByNsTs.value = [];
    pvInodesUsedByNsTs.value = [];
    error.value = null;
  }

  return {
    // Primary Filter State
    selectedRegionId,
    selectedClusterId,
    // Additional Filter State
    selectedProvider,
    selectedNode,
    selectedNamespace,
    selectedPod,
    selectedDeployment,
    selectedPV,
    // State
    overviewData,
    statCards,
    cpuUsagePercentages,
    ramUsagePercentages,
    resourceCountTimeSeries,
    clusterCpuUtilization,
    clusterMemoryUtilization,
    cpuByNamespace,
    memoryByNamespace,
    cpuByInstance,
    memoryByInstance,
    cpuThrottledByNamespace,
    cpuThrottledByInstance,
    podsQoSData,
    podsStatusReason,
    oomEventsByNamespace,
    containerRestarts,
    networkByDevice,
    networkPacketsDropped,
    networkByNamespace,
    networkRxByNamespace,
    networkTxByNamespace,
    networkByInstance,
    networkByInstanceK8sProd,
    hpaTimeSeries,
    hpaMinMaxTimeSeries,
    hpaConditionTimeSeries,
    hpaTotalCount,
    pdbTimeSeries,
    pdbTotalDisruptionsAllowed,
    memoryWorkingSetByPod,
    cpuByPod,
    memoryByPod,
    cpuThrottledByPod,
    oomKilledByPod,
    diskByNode,
    networkByNode,
    nodeCondDiskPressure,
    nodeCondMemPressure,
    nodeCondPidPressure,
    nodeCondNetUnavailable,
    nodeMetricsCpu,
    nodeMetricsMemory,
    // Namespace workload gauge TS
    nsPodCountTs,
    nsDeployCountTs,
    nsServiceCountTs,
    nsIngressCountTs,
    // Deployment replica gauge TS
    depDesiredReplicasTs,
    depAvailableReplicasTs,
    depUnavailableReplicasTs,
    depUpdatedReplicasTs,
    // PV gauge TS
    pvPhaseTs,
    pvStorageClassTs,
    pvCapacityByClassTs,
    pvUsageByNsTs,
    pvInodesUsedByNsTs,
    namespaces,
    nodes,
    loading,
    nodeMetricsLoading,
    error,
    lastFetchTime,
    // Getters
    hasData,
    nodeCount,
    namespaceCount,
    runningPodsCount,
    currentInterval,
    filterOptions,
    activeFilters,
    hasActiveFilters,
    // Live mode cluster state
    liveClusters,
    // Actions
    fetchOverview,
    fetchNamespaces,
    fetchNodes,
    fetchNodeMetrics,
    loadClusters,
    refreshData,
    clearData,
    // Region/Cluster Actions
    getRegions,
    getClusters,
    setRegion,
    setCluster,
    initializeSelection,
    // Additional Filter Actions
    setProvider,
    setNode,
    setNamespace,
    setPod,
    setDeployment,
    setPV,
    loadFilterResources,
    clearAdditionalFilters,
    resetAllFilters,
    clearFilter,
  };
});

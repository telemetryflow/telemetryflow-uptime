/**
 * useServiceIntelligence — Phase 1 (Discover Services) composable.
 *
 * Owns ALL state, fetch, filters, debounced search, derived stats, polling, and
 * lifecycle for the Service Intelligence "Discover" tab. Reuses the Service Map
 * polling composable and the trace-first discovery data (via the SIN endpoint).
 */

import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { SelectOption } from "naive-ui";
import { useAppStore } from "@/store";
import { serviceIntelligenceApi } from "@/api/service-intelligence";
import type {
  ServiceNode,
  ServiceStatus,
  ServiceType,
  ServiceTopologySummary,
  ServiceResourceRow,
  ServiceResourceTrends,
  ServiceResourceStat,
  ServiceRedSummary,
  ServiceRedTimeSeries,
  ServiceTopEndpoint,
  ServiceCorrelationGraph,
  ServiceCorrelatedLog,
  ServiceCorrelationStat,
  ServiceNetworkGraph,
  ServiceNetworkFlow,
  ServiceNetworkStat,
  ServiceBackend,
  ServiceBackendStat,
} from "@/api/service-intelligence";
import { useServiceMapPolling } from "@/composables/useServiceMapPolling";

const SEARCH_DEBOUNCE_MS = 300;
const INFRA_NAMESPACES = new Set(["infrastructure", "platform"]);

export function useServiceIntelligence() {
  const { t } = useI18n();
  const appStore = useAppStore();

  // ── State ──────────────────────────────────────────────────────────────
  const loading = ref(false);
  const services = ref<ServiceNode[]>([]);
  const summary = ref<ServiceTopologySummary | null>(null);

  const searchQuery = ref("");
  const debouncedSearch = ref("");
  // Multi-select categorical filters (empty array = all).
  const filterStatus = ref<ServiceStatus[]>([]);
  const filterType = ref<ServiceType[]>([]);
  const filterNamespace = ref<string[]>([]);
  const filterEnvironment = ref<string[]>([]);

  const selectedService = ref<ServiceNode | null>(null);
  const showDetailPanel = ref(false);

  // ── Phase 2 — Resources of a service ──────────────────────────────────────
  const EMPTY_RESOURCE_TRENDS: ServiceResourceTrends = {
    cpu: [],
    memory: [],
    disk: [],
    network: [],
  };
  const EMPTY_RESOURCE_STAT: ServiceResourceStat = {
    podsReady: 0,
    podsTotal: 0,
    cpuUsedMilli: null,
    memUsedMi: null,
    restarts: 0,
  };
  const resourcesLoading = ref(false);
  const resources = ref<ServiceResourceRow[]>([]);
  const resourceTrends = ref<ServiceResourceTrends>({ ...EMPTY_RESOURCE_TRENDS });
  const resourceStat = ref<ServiceResourceStat>({ ...EMPTY_RESOURCE_STAT });
  const selectedResourceService = ref<ServiceNode | null>(null);

  // ── Phase 3 — RED/USE realtime ─────────────────────────────────────────────
  const EMPTY_RED_SUMMARY: ServiceRedSummary = {
    available: false,
    requestRate: null,
    errorRate: null,
    p50: null,
    p99: null,
  };
  const EMPTY_RED_TIMESERIES: ServiceRedTimeSeries = {
    latency: [],
    requestRate: [],
    errorRate: [],
  };
  const redUseLoading = ref(false);
  const redSummary = ref<ServiceRedSummary>({ ...EMPTY_RED_SUMMARY });
  const redTimeSeries = ref<ServiceRedTimeSeries>({ ...EMPTY_RED_TIMESERIES });
  const topEndpoints = ref<ServiceTopEndpoint[]>([]);
  const redUseTrends = ref<ServiceResourceTrends>({ ...EMPTY_RESOURCE_TRENDS });
  const selectedRedUseService = ref<ServiceNode | null>(null);

  // ── Phase 4 — Correlation (trace ↔ log ↔ node-graph) ────────────────────────
  const EMPTY_CORRELATION_GRAPH: ServiceCorrelationGraph = { nodes: [], edges: [] };
  const EMPTY_CORRELATION_STAT: ServiceCorrelationStat = {
    traceDependencies: 0,
    errorLogs: 0,
    totalLogs: 0,
    correlatedServices: 0,
  };
  const correlationLoading = ref(false);
  const correlationGraph = ref<ServiceCorrelationGraph>({ ...EMPTY_CORRELATION_GRAPH });
  const correlationLogs = ref<ServiceCorrelatedLog[]>([]);
  const correlationStat = ref<ServiceCorrelationStat>({ ...EMPTY_CORRELATION_STAT });
  const selectedCorrelationService = ref<ServiceNode | null>(null);

  // ── Phase 5 — Network correlation ───────────────────────────────────────────
  const EMPTY_NETWORK_GRAPH: ServiceNetworkGraph = { nodes: [], edges: [] };
  const EMPTY_NETWORK_STAT: ServiceNetworkStat = {
    connectedNodes: 0,
    ingressBytesPerSec: null,
    egressBytesPerSec: null,
    activeFlows: 0,
  };
  const networkLoading = ref(false);
  const networkGraph = ref<ServiceNetworkGraph>({ ...EMPTY_NETWORK_GRAPH });
  const networkFlows = ref<ServiceNetworkFlow[]>([]);
  const networkStat = ref<ServiceNetworkStat>({ ...EMPTY_NETWORK_STAT });
  const selectedNetworkService = ref<ServiceNode | null>(null);

  // ── Phase 6 — Backends (DB / Cache / Queue) ─────────────────────────────────
  const EMPTY_BACKEND_STAT: ServiceBackendStat = {
    databases: 0,
    caches: 0,
    queues: 0,
    unhealthy: 0,
  };
  const backendsLoading = ref(false);
  const backends = ref<ServiceBackend[]>([]);
  const backendStat = ref<ServiceBackendStat>({ ...EMPTY_BACKEND_STAT });
  const selectedBackendService = ref<ServiceNode | null>(null);

  // ── SLO/SLA panel (TODO-07.5) ───────────────────────────────────────────────
  // Reuses the RED/USE endpoint for REAL SLIs; SLO targets are a labeled
  // reference (no per-service SLO config exists). No new endpoint / SQL.
  const EMPTY_SLO_SLI: ServiceRedSummary = {
    available: false,
    requestRate: null,
    errorRate: null,
    p50: null,
    p99: null,
  };
  const showSloPanel = ref(false);
  const sloService = ref<ServiceNode | null>(null);
  const sloSli = ref<ServiceRedSummary>({ ...EMPTY_SLO_SLI });
  const sloLoading = ref(false);

  // ── Debounced search ─────────────────────────────────────────────────────
  let searchTimer: ReturnType<typeof setTimeout> | null = null;
  watch(searchQuery, (val) => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      debouncedSearch.value = val;
    }, SEARCH_DEBOUNCE_MS);
  });

  // ── Filtered services ──────────────────────────────────────────────────
  const filteredServices = computed(() => {
    let result = services.value;

    if (debouncedSearch.value) {
      const q = debouncedSearch.value.toLowerCase();
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.displayName || "").toLowerCase().includes(q) ||
          s.namespace.toLowerCase().includes(q),
      );
    }
    if (filterStatus.value.length) {
      result = result.filter((s) => filterStatus.value.includes(s.status));
    }
    if (filterType.value.length > 0) {
      result = result.filter((s) => filterType.value.includes(s.type));
    }
    if (filterNamespace.value.length) {
      result = result.filter((s) => filterNamespace.value.includes(s.namespace));
    }
    if (filterEnvironment.value.length) {
      result = result.filter(
        (s) => !!s.environment && filterEnvironment.value.includes(s.environment),
      );
    }
    return result;
  });

  // ── Dependency count per service (both directions), from summary edges ────
  // Discovery returns per-service metrics only; the dependency count shown per
  // row is derived from the number of distinct upstreams/downstreams captured
  // in the service metadata when present, else 0 (rendered as "—" in the view).
  function dependencyCount(s: ServiceNode): number {
    // ServiceNode carries no dependency edges in the discovery payload; the
    // backend may stamp a real count onto metadata. Absent → 0 (rendered "—").
    const meta = (s as { metadata?: Record<string, unknown> }).metadata ?? {};
    const raw = meta.dependencyCount;
    return typeof raw === "number" ? raw : 0;
  }

  const isInfra = (s: ServiceNode): boolean =>
    INFRA_NAMESPACES.has(s.namespace);

  // ── Derived stats (real, with store fallback so never blank live) ─────────
  const stats = computed(() => {
    const s = summary.value;
    const list = services.value;
    const fallbackTotal = list.length;
    return {
      totalServices: s?.totalServices ?? fallbackTotal,
      healthyServices:
        s?.healthyServices ?? list.filter((x) => x.status === "healthy").length,
      degradedServices:
        s?.degradedServices ??
        list.filter((x) => x.status === "degraded").length,
      unhealthyServices:
        s?.unhealthyServices ??
        list.filter((x) => x.status === "unhealthy").length,
      totalDependencies: s?.totalDependencies ?? 0,
      avgErrorRate:
        s?.avgErrorRate ??
        (fallbackTotal > 0
          ? Math.round(
              (list.reduce((acc, x) => acc + (x.metrics?.errorRate ?? 0), 0) /
                fallbackTotal) *
                100,
            ) / 100
          : 0),
    };
  });

  const servicesWithTraces = computed(
    () =>
      services.value.filter(
        (s) =>
          (Array.isArray(s.tags) && s.tags.includes("traces")) ||
          (s.metrics?.requestRate ?? 0) > 0,
      ).length,
  );

  const avgP99Latency = computed(() => {
    const withP99 = services.value.filter((s) => (s.metrics?.p99Latency ?? 0) > 0);
    if (withP99.length === 0) return 0;
    return (
      Math.round(
        (withP99.reduce((acc, s) => acc + (s.metrics?.p99Latency ?? 0), 0) /
          withP99.length) *
          10,
      ) / 10
    );
  });

  // ── Filter option lists ──────────────────────────────────────────────────
  const statusOptions = computed<SelectOption[]>(() => [
    { label: t("monitoring.serviceIntelligence.status.healthy"), value: "healthy" },
    { label: t("monitoring.serviceIntelligence.status.degraded"), value: "degraded" },
    { label: t("monitoring.serviceIntelligence.status.unhealthy"), value: "unhealthy" },
    { label: t("monitoring.serviceIntelligence.status.unknown"), value: "unknown" },
  ]);

  const typeOptions = computed<SelectOption[]>(() => [
    { label: t("monitoring.serviceIntelligence.type.api"), value: "api" },
    { label: t("monitoring.serviceIntelligence.type.worker"), value: "worker" },
    { label: t("monitoring.serviceIntelligence.type.database"), value: "database" },
    { label: t("monitoring.serviceIntelligence.type.cache"), value: "cache" },
    { label: t("monitoring.serviceIntelligence.type.queue"), value: "queue" },
    { label: t("monitoring.serviceIntelligence.type.gateway"), value: "gateway" },
    { label: t("monitoring.serviceIntelligence.type.external"), value: "external" },
    { label: t("monitoring.serviceIntelligence.type.frontend"), value: "frontend" },
    { label: t("monitoring.serviceIntelligence.type.storage"), value: "storage" },
  ]);

  const namespaceOptions = computed<SelectOption[]>(() => {
    const set = new Set(
      services.value
        .map((s) => s.namespace)
        .filter((v): v is string => !!v && v.trim() !== ""),
    );
    return Array.from(set)
      .sort()
      .map((v) => ({ label: v, value: v }));
  });

  const environmentOptions = computed<SelectOption[]>(() => {
    const set = new Set(
      services.value
        .map((s) => s.environment)
        .filter((v): v is string => !!v && v.trim() !== ""),
    );
    return Array.from(set)
      .sort()
      .map((v) => ({ label: v, value: v }));
  });

  // ── Fetch ──────────────────────────────────────────────────────────────
  async function fetchServices() {
    loading.value = true;
    try {
      const result = await serviceIntelligenceApi.getServices();
      services.value = result?.services ?? [];
      summary.value = result?.summary ?? null;
    } catch (err: any) {
      console.error(
        "[ServiceIntelligence] fetchServices error:",
        err?.response?.data ?? err?.message ?? err,
      );
      services.value = [];
      summary.value = null;
    } finally {
      loading.value = false;
    }
  }

  function openDetail(row: ServiceNode) {
    selectedService.value = row;
    showDetailPanel.value = true;
  }

  // ── Resources fetch (Phase 2) ──────────────────────────────────────────────
  async function fetchResources(service: ServiceNode | null) {
    selectedResourceService.value = service;
    if (!service) {
      resources.value = [];
      resourceTrends.value = { ...EMPTY_RESOURCE_TRENDS };
      resourceStat.value = { ...EMPTY_RESOURCE_STAT };
      return;
    }
    resourcesLoading.value = true;
    try {
      const from = new Date(appStore.globalTimeRange.start).toISOString();
      const to = new Date(appStore.globalTimeRange.end).toISOString();
      const result = await serviceIntelligenceApi.getServiceResources(service.id, {
        name: service.name,
        namespace: service.namespace,
        from,
        to,
      });
      resources.value = result?.resources ?? [];
      resourceTrends.value = result?.trends ?? { ...EMPTY_RESOURCE_TRENDS };
      resourceStat.value = result?.stat ?? { ...EMPTY_RESOURCE_STAT };
    } catch (err: any) {
      console.error(
        "[ServiceIntelligence] fetchResources error:",
        err?.response?.data ?? err?.message ?? err,
      );
      resources.value = [];
      resourceTrends.value = { ...EMPTY_RESOURCE_TRENDS };
      resourceStat.value = { ...EMPTY_RESOURCE_STAT };
    } finally {
      resourcesLoading.value = false;
    }
  }

  // ── RED/USE fetch (Phase 3) ────────────────────────────────────────────────
  async function fetchRedUse(service: ServiceNode | null) {
    selectedRedUseService.value = service;
    if (!service) {
      redSummary.value = { ...EMPTY_RED_SUMMARY };
      redTimeSeries.value = { ...EMPTY_RED_TIMESERIES };
      topEndpoints.value = [];
      redUseTrends.value = { ...EMPTY_RESOURCE_TRENDS };
      return;
    }
    redUseLoading.value = true;
    try {
      const from = new Date(appStore.globalTimeRange.start).toISOString();
      const to = new Date(appStore.globalTimeRange.end).toISOString();
      const result = await serviceIntelligenceApi.getServiceRedUse(service.id, {
        name: service.name,
        namespace: service.namespace,
        from,
        to,
      });
      redSummary.value = result?.red ?? { ...EMPTY_RED_SUMMARY };
      redTimeSeries.value = result?.timeSeries ?? { ...EMPTY_RED_TIMESERIES };
      topEndpoints.value = result?.topEndpoints ?? [];
      redUseTrends.value = result?.use ?? { ...EMPTY_RESOURCE_TRENDS };
    } catch (err: any) {
      console.error(
        "[ServiceIntelligence] fetchRedUse error:",
        err?.response?.data ?? err?.message ?? err,
      );
      redSummary.value = { ...EMPTY_RED_SUMMARY };
      redTimeSeries.value = { ...EMPTY_RED_TIMESERIES };
      topEndpoints.value = [];
      redUseTrends.value = { ...EMPTY_RESOURCE_TRENDS };
    } finally {
      redUseLoading.value = false;
    }
  }

  // ── Correlation fetch (Phase 4) ─────────────────────────────────────────────
  async function fetchCorrelations(service: ServiceNode | null) {
    selectedCorrelationService.value = service;
    if (!service) {
      correlationGraph.value = { ...EMPTY_CORRELATION_GRAPH };
      correlationLogs.value = [];
      correlationStat.value = { ...EMPTY_CORRELATION_STAT };
      return;
    }
    correlationLoading.value = true;
    try {
      const from = new Date(appStore.globalTimeRange.start).toISOString();
      const to = new Date(appStore.globalTimeRange.end).toISOString();
      const result = await serviceIntelligenceApi.getServiceCorrelations(service.id, {
        name: service.name,
        namespace: service.namespace,
        from,
        to,
      });
      correlationGraph.value = result?.graph ?? { ...EMPTY_CORRELATION_GRAPH };
      correlationLogs.value = result?.logs ?? [];
      correlationStat.value = result?.stat ?? { ...EMPTY_CORRELATION_STAT };
    } catch (err: any) {
      console.error(
        "[ServiceIntelligence] fetchCorrelations error:",
        err?.response?.data ?? err?.message ?? err,
      );
      correlationGraph.value = { ...EMPTY_CORRELATION_GRAPH };
      correlationLogs.value = [];
      correlationStat.value = { ...EMPTY_CORRELATION_STAT };
    } finally {
      correlationLoading.value = false;
    }
  }

  // ── Network fetch (Phase 5) ─────────────────────────────────────────────────
  async function fetchNetwork(service: ServiceNode | null) {
    selectedNetworkService.value = service;
    if (!service) {
      networkGraph.value = { ...EMPTY_NETWORK_GRAPH };
      networkFlows.value = [];
      networkStat.value = { ...EMPTY_NETWORK_STAT };
      return;
    }
    networkLoading.value = true;
    try {
      const from = new Date(appStore.globalTimeRange.start).toISOString();
      const to = new Date(appStore.globalTimeRange.end).toISOString();
      const result = await serviceIntelligenceApi.getServiceNetwork(service.id, {
        name: service.name,
        namespace: service.namespace,
        from,
        to,
      });
      networkGraph.value = result?.graph ?? { ...EMPTY_NETWORK_GRAPH };
      networkFlows.value = result?.flows ?? [];
      networkStat.value = result?.stat ?? { ...EMPTY_NETWORK_STAT };
    } catch (err: any) {
      console.error(
        "[ServiceIntelligence] fetchNetwork error:",
        err?.response?.data ?? err?.message ?? err,
      );
      networkGraph.value = { ...EMPTY_NETWORK_GRAPH };
      networkFlows.value = [];
      networkStat.value = { ...EMPTY_NETWORK_STAT };
    } finally {
      networkLoading.value = false;
    }
  }

  // ── Backends fetch (Phase 6) ────────────────────────────────────────────────
  async function fetchBackends(service: ServiceNode | null) {
    selectedBackendService.value = service;
    if (!service) {
      backends.value = [];
      backendStat.value = { ...EMPTY_BACKEND_STAT };
      return;
    }
    backendsLoading.value = true;
    try {
      const from = new Date(appStore.globalTimeRange.start).toISOString();
      const to = new Date(appStore.globalTimeRange.end).toISOString();
      const result = await serviceIntelligenceApi.getServiceBackends(service.id, {
        name: service.name,
        namespace: service.namespace,
        from,
        to,
      });
      backends.value = result?.backends ?? [];
      backendStat.value = result?.stat ?? { ...EMPTY_BACKEND_STAT };
    } catch (err: any) {
      console.error(
        "[ServiceIntelligence] fetchBackends error:",
        err?.response?.data ?? err?.message ?? err,
      );
      backends.value = [];
      backendStat.value = { ...EMPTY_BACKEND_STAT };
    } finally {
      backendsLoading.value = false;
    }
  }

  // ── SLO/SLA fetch (TODO-07.5) ───────────────────────────────────────────────
  // Opens the SLO panel for a service and loads its REAL SLIs via the RED/USE
  // endpoint. SLO attainment / error budget / burn are derived client-side
  // against a labeled reference target (no per-service SLO config source).
  async function openSlo(service: ServiceNode | null) {
    sloService.value = service;
    showSloPanel.value = true;
    if (!service) {
      sloSli.value = { ...EMPTY_SLO_SLI };
      return;
    }
    sloLoading.value = true;
    try {
      const from = new Date(appStore.globalTimeRange.start).toISOString();
      const to = new Date(appStore.globalTimeRange.end).toISOString();
      const result = await serviceIntelligenceApi.getServiceRedUse(service.id, {
        name: service.name,
        namespace: service.namespace,
        from,
        to,
      });
      const red = result?.red;
      const hasRed =
        !!red &&
        (red.requestRate != null ||
          red.errorRate != null ||
          red.p50 != null ||
          red.p99 != null);
      if (hasRed) {
        sloSli.value = red;
      } else if (service.metrics) {
        // Fallback: the dedicated RED-summary endpoint returned nothing, but the
        // Discover row already carries real RED metrics for this service — use
        // them so SLI/SLO isn't blank when the service clearly has data. No
        // fabrication: only the service's own metrics are used.
        const m = service.metrics;
        sloSli.value = {
          available:
            (m.requestRate ?? 0) > 0 ||
            (m.errorRate ?? 0) > 0 ||
            (m.p99Latency ?? 0) > 0,
          requestRate: m.requestRate ?? null,
          errorRate: m.errorRate ?? null,
          p50: m.p50Latency ?? null,
          p99: m.p99Latency ?? null,
        };
      } else {
        sloSli.value = { ...EMPTY_SLO_SLI };
      }
    } catch (err: any) {
      console.error(
        "[ServiceIntelligence] openSlo error:",
        err?.response?.data ?? err?.message ?? err,
      );
      sloSli.value = { ...EMPTY_SLO_SLI };
    } finally {
      sloLoading.value = false;
    }
  }

  // ── Polling + lifecycle ──────────────────────────────────────────────────
  const { startPolling, stopPolling } = useServiceMapPolling(fetchServices);

  onMounted(() => {
    fetchServices();
    startPolling();
  });

  watch(
    () => appStore.globalTimeRange,
    () => {
      fetchServices();
    },
    { deep: true },
  );

  onUnmounted(() => {
    stopPolling();
    if (searchTimer) clearTimeout(searchTimer);
  });

  return {
    // state
    loading,
    services,
    summary,
    searchQuery,
    filterStatus,
    filterType,
    filterNamespace,
    filterEnvironment,
    selectedService,
    showDetailPanel,
    // derived
    filteredServices,
    stats,
    servicesWithTraces,
    avgP99Latency,
    // options
    statusOptions,
    typeOptions,
    namespaceOptions,
    environmentOptions,
    // helpers
    dependencyCount,
    isInfra,
    // resources (Phase 2)
    resourcesLoading,
    resources,
    resourceTrends,
    resourceStat,
    selectedResourceService,
    // red/use (Phase 3)
    redUseLoading,
    redSummary,
    redTimeSeries,
    topEndpoints,
    redUseTrends,
    selectedRedUseService,
    // correlation (Phase 4)
    correlationLoading,
    correlationGraph,
    correlationLogs,
    correlationStat,
    selectedCorrelationService,
    // network (Phase 5)
    networkLoading,
    networkGraph,
    networkFlows,
    networkStat,
    selectedNetworkService,
    // backends (Phase 6)
    backendsLoading,
    backends,
    backendStat,
    selectedBackendService,
    fetchBackends,
    // slo/sla panel (TODO-07.5)
    showSloPanel,
    sloService,
    sloSli,
    sloLoading,
    // actions
    fetchServices,
    openDetail,
    fetchResources,
    fetchRedUse,
    fetchCorrelations,
    fetchNetwork,
    openSlo,
  };
}

// =============================================================================
// Composable — Service Map Dependency Graph data + state (UI-unification Wave 1)
// Owns ALL state, fetch, filters, polling and drawer wiring for
// dependency-graph.vue. Backed by the existing service-map backend module
// (serviceMapApi.getTopology / getServiceMetrics) with config.useMock fallback.
// =============================================================================
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import type { SelectOption } from "naive-ui";
import { useLayoutStore } from "@/platform/stores/layout";
import { useAppStore } from "@/store";
import type { NodeGraphNode, NodeGraphEdge } from "@/platform";
import { serviceMapApi } from "@/api/service-map";
import type {
  ServiceNode,
  ServiceDependency,
  ServiceStatus,
  ServiceType,
  ServiceTopology,
  ServiceDetailedMetrics,
} from "@/api/service-map";

// Fixed status ordering + i18n label keys (reused from the Map tab / SIN).
const STATUS_ORDER: ServiceStatus[] = [
  "healthy",
  "degraded",
  "unhealthy",
  "unknown",
];
const STATUS_LABEL_KEY: Record<ServiceStatus, string> = {
  healthy: "monitoring.serviceMap.status.healthy",
  degraded: "monitoring.serviceMap.status.degraded",
  unhealthy: "monitoring.serviceMap.status.unhealthy",
  unknown: "monitoring.serviceMap.status.unknown",
};
// Fixed type ordering + i18n label keys (mirrors ServiceType union).
const TYPE_ORDER: ServiceType[] = [
  "api",
  "worker",
  "database",
  "cache",
  "queue",
  "gateway",
  "external",
  "frontend",
  "storage",
];
const TYPE_LABEL_KEY: Record<ServiceType, string> = {
  api: "monitoring.serviceMap.type.api",
  worker: "monitoring.serviceMap.type.worker",
  database: "monitoring.serviceMap.type.database",
  cache: "monitoring.serviceMap.type.cache",
  queue: "monitoring.serviceMap.type.queue",
  gateway: "monitoring.serviceMap.type.gateway",
  external: "monitoring.serviceMap.type.external",
  frontend: "monitoring.serviceMap.type.frontend",
  storage: "monitoring.serviceMap.type.storage",
};

const EM_DASH = "—";

// Trace-derived metric formatter: renders "—" (em dash) when the value is
// genuinely absent — null/undefined, OR 0 when the source is catalog-only
// (no real trace metrics: unknown-status nodes / catalog-sourced edges).
// Never fabricates a 0 as if it were an observed value.
function fmtOrDash(
  value: number | null | undefined,
  format: (n: number) => string,
  absentWhenZero = false,
): string {
  if (value === null || value === undefined) return EM_DASH;
  if (value === 0 && absentWhenZero) return EM_DASH;
  return format(value);
}

// service health → node-graph status (online / degraded / offline / unknown)
function statusToNodeStatus(
  status: ServiceStatus,
): "online" | "degraded" | "offline" | "unknown" {
  switch (status) {
    case "healthy":
      return "online";
    case "degraded":
      return "degraded";
    case "unhealthy":
      return "offline";
    default:
      return "unknown";
  }
}

// error rate (%) → utilization band so the shared renderer colors the edge:
//   <1% → green (util < 70), 1-5% → amber (70-89), >5% → red (>= 90)
function errorRateToUtilization(errorRate: number): number {
  if (errorRate > 5) return 95;
  if (errorRate > 1) return 80;
  return 30;
}

// Edge tooltip rows — trace-derived RED metrics graceful-dash when absent.
// Catalog-sourced edges (metadata.source === "catalog") have no observed
// traffic, so their zeros render as "—" rather than fabricated numbers.
function buildEdgeMeta(d: ServiceDependency): { label: string; value: string; color?: string }[] {
  const absent = (d.metadata as { source?: string } | undefined)?.source === "catalog";
  const hasErrorRate =
    d.errorRate !== null &&
    d.errorRate !== undefined &&
    !(d.errorRate === 0 && absent);
  return [
    { label: "Protocol", value: d.protocol || d.type },
    {
      label: "Error rate",
      value: fmtOrDash(d.errorRate, (v) => `${v}%`, absent),
      color: hasErrorRate
        ? d.errorRate > 5
          ? "#ef4444"
          : d.errorRate > 1
            ? "#f59e0b"
            : "#22c55e"
        : undefined,
    },
    { label: "Latency (avg)", value: fmtOrDash(d.avgLatency, (v) => `${v} ms`, absent) },
    { label: "Latency (p99)", value: fmtOrDash(d.p99Latency, (v) => `${v} ms`, absent) },
    { label: "Throughput", value: fmtOrDash(d.requestRate, (v) => `${v}/min`, absent) },
  ];
}

export function useServiceMapData() {
  const layoutStore = useLayoutStore();
  const { t } = useI18n();

  // ── Filters / controls ──────────────────────────────────────────────────────
  const filterSearch = ref<string>("");
  const filterType = ref<ServiceType[]>([]);
  // Multi-select categorical filters (empty array = all).
  const filterEnvironment = ref<string[]>([]);
  const filterNamespace = ref<string[]>([]);
  const filterStatus = ref<ServiceStatus[]>([]);

  // ── Data ────────────────────────────────────────────────────────────────────
  const loading = ref(false);
  const topology = ref<ServiceTopology | null>(null);
  const services = ref<ServiceNode[]>([]);
  const dependencies = ref<ServiceDependency[]>([]);

  // ── Drawer ──────────────────────────────────────────────────────────────────
  const selectedService = ref<ServiceNode | null>(null);
  const serviceMetrics = ref<ServiceDetailedMetrics | null>(null);
  const metricsLoading = ref(false);

  // ── Filter option lists (derived from real data) ────────────────────────────
  // Status + Type: keep the canonical order but only surface values that are
  // actually present in the loaded services (never a dead option). Labels are
  // i18n (reused serviceMap.status.* / serviceMap.type.* keys).
  const statusOptions = computed<SelectOption[]>(() => {
    const present = new Set(services.value.map((s) => s.status));
    return STATUS_ORDER.filter((s) => present.has(s)).map((s) => ({
      label: t(STATUS_LABEL_KEY[s]),
      value: s,
    }));
  });
  const typeOptions = computed<SelectOption[]>(() => {
    const present = new Set(services.value.map((s) => s.type));
    return TYPE_ORDER.filter((ty) => present.has(ty)).map((ty) => ({
      label: t(TYPE_LABEL_KEY[ty]),
      value: ty,
    }));
  });
  const environmentOptions = computed<SelectOption[]>(() => {
    const envs = [
      ...new Set(
        services.value
          .map((s) => s.environment)
          .filter((v): v is string => !!v && v.trim() !== ""),
      ),
    ].sort();
    return envs.map((e) => ({ label: e, value: e }));
  });
  const namespaceOptions = computed<SelectOption[]>(() => {
    const nss = [
      ...new Set(
        services.value
          .map((s) => s.namespace)
          .filter((v): v is string => !!v && v.trim() !== ""),
      ),
    ].sort();
    return nss.map((n) => ({ label: n, value: n }));
  });

  // ── Filtered services + edges (only edges whose endpoints survive) ──────────
  // Search matches name / display name / namespace (mirrors the SIN Discover
  // filter). Every control narrows the node set; edges are then reduced to those
  // whose BOTH endpoints survive (no dangling edges) in filteredDependencies.
  const filteredServices = computed(() => {
    let result = services.value;
    const q = filterSearch.value.trim().toLowerCase();
    if (q)
      result = result.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          (s.displayName || "").toLowerCase().includes(q) ||
          (s.namespace || "").toLowerCase().includes(q),
      );
    if (filterStatus.value.length)
      result = result.filter((s) => filterStatus.value.includes(s.status));
    if (filterType.value.length > 0)
      result = result.filter((s) => filterType.value.includes(s.type));
    if (filterNamespace.value.length)
      result = result.filter((s) => filterNamespace.value.includes(s.namespace));
    if (filterEnvironment.value.length)
      result = result.filter(
        (s) => !!s.environment && filterEnvironment.value.includes(s.environment),
      );
    return result;
  });

  const filteredDependencies = computed(() => {
    const ids = new Set(filteredServices.value.map((s) => s.id));
    return dependencies.value.filter(
      (d) => ids.has(d.sourceServiceId) && ids.has(d.targetServiceId),
    );
  });

  // ── Graph model for the shared TfoNodeGraph ─────────────────────────────────
  const graphNodes = computed<NodeGraphNode[]>(() =>
    filteredServices.value.map((s) => {
      // Unknown-status nodes are catalog-only (no observed trace metrics) →
      // zero values are absent, render as "—" not a fabricated 0.
      const absent = s.status === "unknown";
      const errorRate = s.metrics?.errorRate;
      const hasErrorRate =
        errorRate !== null &&
        errorRate !== undefined &&
        !(errorRate === 0 && absent);
      return {
        id: s.id,
        label: s.displayName || s.name,
        kind: s.type,
        status: statusToNodeStatus(s.status),
        health: Math.max(0, Math.min(1, (s.metrics?.successRate ?? 0) / 100)),
        meta: [
          { label: "Type", value: s.type },
          { label: "Namespace", value: s.namespace },
          {
            label: "Error rate",
            value: fmtOrDash(errorRate, (v) => `${v}%`, absent),
            color: hasErrorRate
              ? (errorRate as number) > 5
                ? "#ef4444"
                : (errorRate as number) > 1
                  ? "#f59e0b"
                  : "#22c55e"
              : undefined,
          },
          { label: "P99", value: fmtOrDash(s.metrics?.p99Latency, (v) => `${v} ms`, absent) },
          { label: "Req rate", value: fmtOrDash(s.metrics?.requestRate, (v) => `${v}/min`, absent) },
        ],
      };
    }),
  );

  const graphEdges = computed<NodeGraphEdge[]>(() =>
    filteredDependencies.value.map((d) => ({
      source: d.sourceServiceId,
      target: d.targetServiceId,
      throughputBps: d.requestRate,
      utilization: errorRateToUtilization(d.errorRate),
      latencyMs: d.avgLatency,
      protocol: d.protocol,
      meta: buildEdgeMeta(d),
    })),
  );

  // ── Stat row (8 cards, real data — rounded up from the 6 core KPIs) ──────────
  const stats = computed(() => {
    const list = filteredServices.value;
    const deps = filteredDependencies.value;
    const byStatus = (s: ServiceStatus) =>
      list.filter((x) => x.status === s).length;
    const avg = (nums: number[]) =>
      nums.length
        ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 100) / 100
        : 0;
    return {
      totalServices: list.length,
      healthyServices: byStatus("healthy"),
      degradedServices: byStatus("degraded"),
      unhealthyServices: byStatus("unhealthy"),
      totalDependencies: deps.length,
      avgErrorRate: avg(list.map((s) => s.metrics?.errorRate ?? 0)),
      avgLatency: avg(list.map((s) => s.metrics?.avgLatency ?? 0)),
      criticalPaths: deps.filter((d) => d.isCriticalPath).length,
    };
  });

  // ── Upstream / downstream of the selected service ───────────────────────────
  const upstreamServices = computed<ServiceNode[]>(() => {
    const svc = selectedService.value;
    if (!svc) return [];
    const srcIds = dependencies.value
      .filter((d) => d.targetServiceId === svc.id)
      .map((d) => d.sourceServiceId);
    return services.value.filter((s) => srcIds.includes(s.id));
  });
  const downstreamServices = computed<ServiceNode[]>(() => {
    const svc = selectedService.value;
    if (!svc) return [];
    const tgtIds = dependencies.value
      .filter((d) => d.sourceServiceId === svc.id)
      .map((d) => d.targetServiceId);
    return services.value.filter((s) => tgtIds.includes(s.id));
  });

  // ── Fetch ───────────────────────────────────────────────────────────────────
  async function load(silent = false): Promise<void> {
    if (!silent) loading.value = true;
    try {
      const res = await serviceMapApi.getTopology();
      topology.value = res;
      services.value = res?.services ?? [];
      dependencies.value = res?.dependencies ?? [];
    } finally {
      if (!silent) loading.value = false;
    }
  }

  async function openService(node: NodeGraphNode): Promise<void> {
    const svc = services.value.find((s) => s.id === node.id) ?? null;
    selectedService.value = svc;
    if (!svc) return;
    layoutStore.toggleDetailPanel(true);
    metricsLoading.value = true;
    serviceMetrics.value = null;
    try {
      // Backend /services/:id/metrics expects :id = the trace SERVICE NAME
      // (see ServiceMap.controller.ts getServiceTraceMetrics), NOT the
      // deterministic node UUID — passing svc.id returned empty results.
      serviceMetrics.value = await serviceMapApi.getServiceMetrics(svc.name);
    } finally {
      metricsLoading.value = false;
    }
  }

  function resetFilters(): void {
    filterSearch.value = "";
    filterType.value = [];
    filterEnvironment.value = [];
    filterNamespace.value = [];
    filterStatus.value = [];
  }

  // ── Polling — uses the GLOBAL refresh interval (topbar auto-refresh dropdown),
  // never a hardcoded value. 0 = off. Re-arms when the global setting changes.
  const appStore = useAppStore();
  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer(): void {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void load(true), appStore.refreshInterval);
    }
  }
  onMounted(() => {
    void load();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
    layoutStore.toggleDetailPanel(false);
  });
  watch(() => appStore.refreshInterval, () => startTimer());

  watch(
    [filterSearch, filterType, filterEnvironment, filterNamespace, filterStatus],
    () => {
      /* client-side filters — recomputed reactively, no refetch needed */
    },
  );

  return {
    // controls
    filterSearch,
    filterType,
    filterEnvironment,
    filterNamespace,
    filterStatus,
    statusOptions,
    typeOptions,
    environmentOptions,
    namespaceOptions,
    // data
    loading,
    services,
    dependencies,
    filteredServices,
    filteredDependencies,
    graphNodes,
    graphEdges,
    stats,
    // drawer
    selectedService,
    serviceMetrics,
    metricsLoading,
    upstreamServices,
    downstreamServices,
    // actions
    load,
    openService,
    resetFilters,
  };
}

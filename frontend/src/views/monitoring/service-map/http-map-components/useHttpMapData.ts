import { computed, ref, type Ref } from "vue";
import type { SelectOption } from "naive-ui";
import { useI18n } from "vue-i18n";
import type { ServiceNode, ServiceDependency, ServiceStatus } from "@/api/service-map";

/**
 * HTTP Service Map data composable.
 *
 * Derives the HTTP-family subset of the service topology (services that
 * participate in an HTTP/gRPC dependency + the dependencies themselves),
 * owns the HTTP-tab filter state (search / status / namespace), and exposes
 * the real derived KPIs used by the stat-card row.
 *
 * HTTP-family predicate (case-insensitive substring on `protocol`):
 *   protocol includes "http"  → HTTP, HTTPS, HTTP/1.1, HTTP/2, HTTP/Bulk,
 *                                "HTTP / ClickHouse Native", etc.
 *   protocol includes "grpc"  → gRPC, OTLP/gRPC
 * Non-HTTP transports (PostgreSQL, Redis, AMQP, NATS, BullMQ, PromQL,
 * Remote Write, …) are excluded.
 */
export function isHttpProtocol(protocol: string | null | undefined): boolean {
  const p = (protocol ?? "").toLowerCase();
  return p.includes("http") || p.includes("grpc");
}

export function useHttpMapData(
  services: Ref<ServiceNode[]>,
  dependencies: Ref<ServiceDependency[]>,
) {
  const { t } = useI18n();

  // ── Filter state (HTTP tab-local) ──────────────────────────────
  const searchQuery = ref("");
  // Multi-select categorical filters (empty array = all).
  const filterStatus = ref<ServiceStatus[]>([]);
  const filterNamespace = ref<string[]>([]);

  // All HTTP-family dependencies (before service-level filtering).
  const httpDependenciesAll = computed(() =>
    dependencies.value.filter((d: ServiceDependency) => isHttpProtocol(d.protocol)),
  );

  // Services that participate in any HTTP-family dependency.
  const httpServiceIds = computed(() => {
    const ids = new Set<string>();
    for (const d of httpDependenciesAll.value) {
      ids.add(d.sourceServiceId);
      ids.add(d.targetServiceId);
    }
    return ids;
  });

  const httpServices = computed(() =>
    services.value.filter((s: ServiceNode) => httpServiceIds.value.has(s.id)),
  );

  // Apply search / status / namespace filters to the HTTP services.
  const filteredHttpServices = computed(() => {
    let result = httpServices.value;

    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (s: ServiceNode) =>
          s.name.toLowerCase().includes(q) ||
          (s.displayName ?? "").toLowerCase().includes(q) ||
          s.namespace.toLowerCase().includes(q),
      );
    }
    if (filterStatus.value.length) {
      result = result.filter((s: ServiceNode) => filterStatus.value.includes(s.status));
    }
    if (filterNamespace.value.length) {
      result = result.filter((s: ServiceNode) => filterNamespace.value.includes(s.namespace));
    }
    return result;
  });

  // HTTP dependencies whose BOTH endpoints survive the service filter.
  const filteredHttpDependencies = computed(() => {
    const ids = new Set(filteredHttpServices.value.map((s: ServiceNode) => s.id));
    return httpDependenciesAll.value.filter(
      (d: ServiceDependency) => ids.has(d.sourceServiceId) && ids.has(d.targetServiceId),
    );
  });

  // ── Derived KPIs (real data) ───────────────────────────────────
  const httpServicesCount = computed(() => filteredHttpServices.value.length);
  const httpDependenciesCount = computed(() => filteredHttpDependencies.value.length);

  const avgHttpErrorRate = computed(() => {
    const deps = filteredHttpDependencies.value;
    if (deps.length === 0) return 0;
    const sum = deps.reduce((acc, d) => acc + (d.errorRate || 0), 0);
    return Math.round((sum / deps.length) * 100) / 100;
  });

  const avgHttpP99 = computed(() => {
    const deps = filteredHttpDependencies.value;
    if (deps.length === 0) return 0;
    const sum = deps.reduce((acc, d) => acc + (d.p99Latency || 0), 0);
    return Math.round(sum / deps.length);
  });

  // ── Filter select options ──────────────────────────────────────
  const statusOptions = computed<SelectOption[]>(() => [
    { label: t("monitoring.serviceMap.status.healthy"), value: "healthy" },
    { label: t("monitoring.serviceMap.status.degraded"), value: "degraded" },
    { label: t("monitoring.serviceMap.status.unhealthy"), value: "unhealthy" },
    { label: t("monitoring.serviceMap.status.unknown"), value: "unknown" },
  ]);

  const namespaceOptions = computed<SelectOption[]>(() => {
    const set = new Set(
      httpServices.value
        .map((s: ServiceNode) => s.namespace)
        .filter((v): v is string => !!v && v.trim() !== ""),
    );
    return Array.from(set)
      .sort()
      .map((v: string) => ({ label: v, value: v }));
  });

  // Service id → display name lookup (for the dependency table).
  const serviceNameById = computed(() => {
    const map = new Map<string, string>();
    for (const s of services.value) {
      map.set(s.id, s.displayName || s.name);
    }
    return map;
  });

  return {
    // filter state
    searchQuery,
    filterStatus,
    filterNamespace,
    statusOptions,
    namespaceOptions,
    // derived data
    filteredHttpServices,
    filteredHttpDependencies,
    serviceNameById,
    // KPIs
    httpServicesCount,
    httpDependenciesCount,
    avgHttpErrorRate,
    avgHttpP99,
  };
}

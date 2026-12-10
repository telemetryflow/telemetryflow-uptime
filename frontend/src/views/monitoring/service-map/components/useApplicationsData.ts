/**
 * useApplicationsData — Applications datatable data source
 * State / fetch / refresh for the Service Map → Applications datatable.
 * Owns loading, the raw response, derived summary + namespace options and
 * the namespace/search filtering. NO fabrication: null metric fields stay null.
 */
import { computed, ref } from "vue";
import { serviceMapApi } from "@/api/service-map";
import type {
  ApplicationRow,
  ApplicationsSummary,
} from "@/api/service-map";

const EMPTY_SUMMARY: ApplicationsSummary = {
  total: 0,
  sloViolation: 0,
  warning: 0,
  errorsInLogs: 0,
  ok: 0,
};

export function useApplicationsData() {
  const loading = ref(false);
  const applications = ref<ApplicationRow[]>([]);
  const summary = ref<ApplicationsSummary>({ ...EMPTY_SUMMARY });
  const generatedAt = ref<string>("");

  // ── Filter state (Applications tab) ────────────────────────────────────────
  const search = ref<string>("");
  // Multi-select categorical filters (empty array = all).
  const filterProvider = ref<string[]>([]);
  const filterRegion = ref<string[]>([]);
  const filterCluster = ref<string[]>([]);
  const filterStatus = ref<string[]>([]);
  const filterType = ref<string[]>([]);
  const filterEnvironment = ref<string[]>([]);
  const filterNamespace = ref<string[]>([]);
  const filterApplication = ref<string[]>([]);

  // Placeholder tokens that carry no filter signal — a dropdown built only of
  // these reads as an empty "Unknown" filter, so they are excluded. Real values
  // (namespace, type, name, and any populated provider/region/cluster/env from
  // the VM / Agent / Kubernetes / Network sources feeding this endpoint) remain.
  const PLACEHOLDER_TOKENS = new Set(["", "unknown", "n/a", "na", "none", "-", "—"]);

  // Distinct-value option builder — real (non-placeholder) values, sorted.
  function distinctOptions(pick: (a: ApplicationRow) => string | undefined | null) {
    const set = new Set(
      applications.value
        .map(pick)
        .filter((v): v is string => Boolean(v) && !PLACEHOLDER_TOKENS.has(String(v).trim().toLowerCase())),
    );
    return Array.from(set)
      .sort()
      .map((v) => ({ label: v, value: v }));
  }

  const providerOptions = computed(() => distinctOptions((a) => a.provider));
  const regionOptions = computed(() => distinctOptions((a) => a.region));
  const clusterOptions = computed(() => distinctOptions((a) => a.cluster));
  const statusOptions = computed(() => distinctOptions((a) => a.status));
  const typeOptions = computed(() => distinctOptions((a) => a.type));
  const environmentOptions = computed(() => distinctOptions((a) => a.environment));
  const namespaceOptions = computed(() => distinctOptions((a) => a.namespace));
  const applicationOptions = computed(() => distinctOptions((a) => a.name));

  const filteredApplications = computed(() => {
    const term = search.value.trim().toLowerCase();
    return applications.value.filter((a) => {
      if (filterProvider.value.length && !(a.provider != null && filterProvider.value.includes(a.provider))) return false;
      if (filterRegion.value.length && !(a.region != null && filterRegion.value.includes(a.region))) return false;
      if (filterCluster.value.length && !(a.cluster != null && filterCluster.value.includes(a.cluster))) return false;
      if (filterStatus.value.length && !filterStatus.value.includes(a.status)) return false;
      if (filterType.value.length && !filterType.value.includes(a.type)) return false;
      if (filterEnvironment.value.length && !(a.environment != null && filterEnvironment.value.includes(a.environment)))
        return false;
      if (filterNamespace.value.length && !(a.namespace != null && filterNamespace.value.includes(a.namespace)))
        return false;
      if (filterApplication.value.length && !filterApplication.value.includes(a.name))
        return false;
      if (term) {
        const haystack = [a.name, a.namespace, a.type, a.cluster, a.environment]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });
  });

  // Derived stat values — prefer backend summary, fall back to row rollups so
  // the stat row is never blank in live mode.
  const stats = computed(() => {
    const s = summary.value;
    const rows = applications.value;
    const total = s.total || rows.length;
    const ok = s.ok || rows.filter((r) => r.status === "healthy").length;
    const warning = s.warning || rows.filter((r) => r.status === "degraded").length;
    const sloViolation =
      s.sloViolation || rows.filter((r) => r.status === "unhealthy").length;
    const errorsInLogs = s.errorsInLogs || 0;
    const readyInstances = rows.reduce((sum, r) => sum + (r.instances?.ready ?? 0), 0);
    const totalInstances = rows.reduce((sum, r) => sum + (r.instances?.total ?? 0), 0);
    const restarts = rows.reduce((sum, r) => sum + (r.restarts ?? 0), 0);
    const namespaces = new Set(rows.map((r) => r.namespace).filter(Boolean)).size;
    return {
      total,
      ok,
      warning,
      sloViolation,
      errorsInLogs,
      readyInstances,
      totalInstances,
      restarts,
      namespaces,
    };
  });

  async function fetchApplications() {
    loading.value = true;
    try {
      const result = await serviceMapApi.getApplications();
      applications.value = result?.applications ?? [];
      summary.value = result?.summary ?? { ...EMPTY_SUMMARY };
      generatedAt.value = result?.generatedAt ?? "";
    } catch (err: unknown) {
      applications.value = [];
      summary.value = { ...EMPTY_SUMMARY };
      generatedAt.value = "";
      // Surface for debugging without breaking the render path.
      const e = err as { response?: { data?: unknown }; message?: string };
      console.error(
        "[ServiceMap] getApplications error:",
        e?.response?.data ?? e?.message ?? err,
      );
    } finally {
      loading.value = false;
    }
  }

  function resetFilters() {
    search.value = "";
    filterProvider.value = [];
    filterRegion.value = [];
    filterCluster.value = [];
    filterStatus.value = [];
    filterType.value = [];
    filterEnvironment.value = [];
    filterNamespace.value = [];
    filterApplication.value = [];
  }

  return {
    loading,
    applications,
    summary,
    generatedAt,
    // filter state
    search,
    filterProvider,
    filterRegion,
    filterCluster,
    filterStatus,
    filterType,
    filterEnvironment,
    filterNamespace,
    filterApplication,
    // options
    providerOptions,
    regionOptions,
    clusterOptions,
    statusOptions,
    typeOptions,
    environmentOptions,
    namespaceOptions,
    applicationOptions,
    filteredApplications,
    stats,
    fetchApplications,
    resetFilters,
  };
}

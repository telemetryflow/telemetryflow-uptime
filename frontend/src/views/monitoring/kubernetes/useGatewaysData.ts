import { computed, ref, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useAppStore, useKubernetesStore } from "@/store";
import { kubernetesApi } from "@/api/kubernetes";
import type { K8sGateway, K8sHttpRoute } from "@/api/kubernetes";
import { usePagination } from "@/composables/usePagination";
import { formatAge } from "@/utils/format";
import config from "@/config";

export interface GatewayTableData {
  key: string;
  id: string;
  name: string;
  namespace: string;
  gatewayClass: string;
  listeners: string;
  addresses: string;
  attachedRoutes: number;
  status: string;
  age: string;
}

export interface HttpRouteTableData {
  key: string;
  id: string;
  name: string;
  namespace: string;
  parents: string;
  hostnames: string;
  backends: string;
  ruleCount: number;
  age: string;
}

const PROGRAMMED = "Programmed";

export function useGatewaysData() {
  const { t } = useI18n();
  const k8sStore = useKubernetesStore();
  const appStore = useAppStore();
  const { resetPagination } = usePagination();

  const loading = ref(false);
  const searchQuery = ref("");
  const routeSearchQuery = ref("");
  const liveGateways = ref<K8sGateway[]>([]);
  const liveHttpRoutes = ref<K8sHttpRoute[]>([]);

  // ── Filters ─────────────────────────────────────────────────────────────────
  // K8sFilterSection drives provider/region/cluster/namespace via the store;
  // we only read selectedNamespace back to filter the loaded gateways/routes.
  const selectedNamespace = computed(() => k8sStore.selectedNamespace);

  // ── Data loading ───────────────────────────────────────────────────────────
  async function loadData() {
    const clusterId = k8sStore.selectedClusterId;
    if (!clusterId && !config.useMock) return;
    loading.value = true;
    try {
      const [gws, routes] = await Promise.all([
        kubernetesApi.fetchGateways(clusterId || ""),
        kubernetesApi.fetchHttpRoutes(clusterId || ""),
      ]);
      liveGateways.value = Array.isArray(gws) ? gws : [];
      liveHttpRoutes.value = Array.isArray(routes) ? routes : [];
      // Re-resolve an open detail drawer's selection from the fresh lists by its
      // stable id so the panel updates in place across refresh; never null the
      // selection here (that is what snapped the drawer shut on auto-refresh).
      if (selectedGateway.value) {
        const g = liveGateways.value.find(
          (x) => (x.id ?? "") === (selectedGateway.value?.id ?? ""),
        );
        if (g) selectedGateway.value = g;
      }
      if (selectedRoute.value) {
        const r = liveHttpRoutes.value.find(
          (x) => (x.id ?? "") === (selectedRoute.value?.id ?? ""),
        );
        if (r) selectedRoute.value = r;
      }
    } catch (e) {
      console.error("[Gateways] Failed to load:", e);
      liveGateways.value = [];
      liveHttpRoutes.value = [];
    } finally {
      loading.value = false;
    }
  }

  onMounted(async () => {
    await k8sStore.loadClusters();
    if (!k8sStore.hasData) await k8sStore.fetchOverview();
    await loadData();
  });

  watch(
    () => k8sStore.selectedClusterId,
    () => {
      resetPagination();
      loadData();
    },
  );

  let refreshTimer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0)
      refreshTimer = setInterval(() => {
        // Skip auto-refresh while either detail drawer is open so the selection
        // is preserved and the drawer stays open until the user closes it.
        if (showGatewayDrawer.value || showRouteDrawer.value) return;
        loadData();
      }, appStore.refreshInterval);
  }
  onMounted(startTimer);
  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });
  watch(() => appStore.globalTimeRange, () => loadData());
  watch(() => appStore.refreshInterval, startTimer);

  // ── Formatters ─────────────────────────────────────────────────────────────
  function formatListeners(gw: K8sGateway): string {
    const ls = gw.listeners ?? [];
    if (ls.length === 0) return "-";
    return ls
      .map((l) => {
        const base = `${l.protocol}:${l.port}`;
        return l.tlsMode ? `${base} (${l.tlsMode})` : base;
      })
      .join(", ");
  }
  function formatAddresses(gw: K8sGateway): string {
    const a = gw.addresses ?? [];
    if (a.length === 0) return "-";
    return a.map((x) => x.value).join(", ");
  }
  function formatParents(hr: K8sHttpRoute): string {
    const p = hr.parentRefs ?? [];
    if (p.length === 0) return "-";
    return p
      .map((r) => (r.sectionName ? `${r.name}/${r.sectionName}` : r.name))
      .join(", ");
  }
  function formatHostnames(hr: K8sHttpRoute): string {
    const h = hr.hostnames ?? [];
    return h.length === 0 ? "*" : h.join(", ");
  }
  function formatBackends(hr: K8sHttpRoute): string {
    const backs = (hr.rules ?? []).flatMap((r) => r.backendRefs ?? []);
    if (backs.length === 0) return "-";
    return backs
      .map((b) => {
        const svc = `${b.name}:${b.port}`;
        return b.weight != null && b.weight !== 100 ? `${svc} (${b.weight}%)` : svc;
      })
      .join(", ");
  }

  // ── Table data ───────────────────────────────────────────────────────────────
  const gatewayTableData = computed<GatewayTableData[]>(() =>
    liveGateways.value.map((gw, i) => ({
      key: gw.id ?? String(i + 1),
      id: gw.id ?? "",
      name: gw.name ?? "",
      namespace: gw.namespace ?? "",
      gatewayClass: gw.gatewayClassName ?? "-",
      listeners: formatListeners(gw),
      addresses: formatAddresses(gw),
      attachedRoutes: gw.attachedRoutes ?? 0,
      status: gw.status ?? "-",
      age: formatAge(gw.createdAt ?? gw.age ?? ""),
    })),
  );

  const httpRouteTableData = computed<HttpRouteTableData[]>(() =>
    liveHttpRoutes.value.map((hr, i) => ({
      key: hr.id ?? String(i + 1),
      id: hr.id ?? "",
      name: hr.name ?? "",
      namespace: hr.namespace ?? "",
      parents: formatParents(hr),
      hostnames: formatHostnames(hr),
      backends: formatBackends(hr),
      ruleCount: hr.ruleCount ?? (hr.rules ?? []).length,
      age: formatAge(hr.createdAt ?? hr.age ?? ""),
    })),
  );

  const filteredGateways = computed(() => {
    let data = gatewayTableData.value;
    const ns = selectedNamespace.value;
    if (ns) data = data.filter((g) => g.namespace === ns);
    if (searchQuery.value) {
      const q = searchQuery.value.toLowerCase();
      data = data.filter(
        (g) =>
          g.name.toLowerCase().includes(q) ||
          g.namespace.toLowerCase().includes(q) ||
          g.gatewayClass.toLowerCase().includes(q) ||
          g.listeners.toLowerCase().includes(q) ||
          g.addresses.toLowerCase().includes(q),
      );
    }
    return data;
  });

  const filteredHttpRoutes = computed(() => {
    let data = httpRouteTableData.value;
    const ns = selectedNamespace.value;
    if (ns) data = data.filter((r) => r.namespace === ns);
    if (routeSearchQuery.value) {
      const q = routeSearchQuery.value.toLowerCase();
      data = data.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.namespace.toLowerCase().includes(q) ||
          r.parents.toLowerCase().includes(q) ||
          r.hostnames.toLowerCase().includes(q) ||
          r.backends.toLowerCase().includes(q),
      );
    }
    return data;
  });

  // ── Stats (8 cards, real derived values) ──────────────────────────────────────
  const stats = computed(() => {
    const gws = filteredGateways.value;
    const routes = filteredHttpRoutes.value;
    const programmed = gws.filter((g) => g.status === PROGRAMMED).length;
    const hostnames = new Set(
      liveHttpRoutes.value
        .filter((r) => !selectedNamespace.value || r.namespace === selectedNamespace.value)
        .flatMap((r) => r.hostnames ?? []),
    );
    const attachedRoutes = gws.reduce((sum, g) => sum + (g.attachedRoutes || 0), 0);
    const classes = new Set(gws.map((g) => g.gatewayClass).filter(Boolean));
    const namespaces = new Set([
      ...gws.map((g) => g.namespace),
      ...routes.map((r) => r.namespace),
    ]);
    const backends = new Set(
      liveHttpRoutes.value
        .filter((r) => !selectedNamespace.value || r.namespace === selectedNamespace.value)
        .flatMap((r) => (r.rules ?? []).flatMap((rl) => (rl.backendRefs ?? []).map((b) => `${b.namespace ?? ""}/${b.name}`))),
    );
    return {
      totalGateways: gws.length,
      programmed,
      totalRoutes: routes.length,
      totalHostnames: hostnames.size,
      attachedRoutes,
      distinctClasses: classes.size,
      namespaces: namespaces.size,
      backends: backends.size,
    };
  });

  const statPanels = computed(() => [
    { title: t("monitoring.kubernetes.gateways.statTotal"), value: stats.value.totalGateways, icon: "carbon:gateway", color: "primary" as const },
    { title: t("monitoring.kubernetes.gateways.statProgrammed"), value: stats.value.programmed, icon: "carbon:checkmark-outline", color: "success" as const },
    { title: t("monitoring.kubernetes.gateways.statRoutes"), value: stats.value.totalRoutes, icon: "carbon:branch", color: "info" as const },
    { title: t("monitoring.kubernetes.gateways.statHostnames"), value: stats.value.totalHostnames, icon: "carbon:link", color: "info" as const },
    { title: t("monitoring.kubernetes.gateways.statAttachedRoutes"), value: stats.value.attachedRoutes, icon: "carbon:flow", color: "primary" as const },
    { title: t("monitoring.kubernetes.gateways.statClasses"), value: stats.value.distinctClasses, icon: "carbon:categories", color: "warning" as const },
    { title: t("monitoring.kubernetes.gateways.statNamespaces"), value: stats.value.namespaces, icon: "carbon:box", color: "info" as const },
    { title: t("monitoring.kubernetes.gateways.statBackends"), value: stats.value.backends, icon: "carbon:network-3", color: "success" as const },
  ]);

  // ── Detail drawers ───────────────────────────────────────────────────────────
  const showGatewayDrawer = ref(false);
  const selectedGateway = ref<K8sGateway | null>(null);
  function openGateway(row: GatewayTableData) {
    selectedGateway.value =
      liveGateways.value.find((g) => (g.id ?? "") === row.id) ?? null;
    showGatewayDrawer.value = true;
  }

  const showRouteDrawer = ref(false);
  const selectedRoute = ref<K8sHttpRoute | null>(null);
  function openRoute(row: HttpRouteTableData) {
    selectedRoute.value =
      liveHttpRoutes.value.find((r) => (r.id ?? "") === row.id) ?? null;
    showRouteDrawer.value = true;
  }

  function refreshData() {
    loadData();
  }

  function resetFilters() {
    resetPagination();
    k8sStore.resetAllFilters();
  }

  return {
    t,
    loading,
    searchQuery,
    routeSearchQuery,
    // filters
    selectedNamespace,
    // data
    gatewayTableData,
    httpRouteTableData,
    filteredGateways,
    filteredHttpRoutes,
    statPanels,
    refreshData,
    resetFilters,
    // detail drawers
    showGatewayDrawer,
    selectedGateway,
    openGateway,
    showRouteDrawer,
    selectedRoute,
    openRoute,
  };
}

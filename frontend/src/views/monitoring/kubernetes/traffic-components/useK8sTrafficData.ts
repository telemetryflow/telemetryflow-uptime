// =============================================================================
// Composable — Kubernetes Traffic Analysis Explorer data + state (Wave 1)
// Owns all state, fetch, filters and polling for traffic.vue.
// =============================================================================
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useKubernetesStore, useAppStore } from "@/store";
import {
  getTrafficOverview,
  getTrafficSources,
  getTrafficFlows,
  getTrafficTopPaths,
  getTrafficDns,
  getTrafficDrops,
  type TrafficOverview,
  type TrafficSources,
  type TrafficFlow,
  type TrafficFlowsResponse,
  type TrafficPath,
  type TrafficDns,
  type TrafficDrop,
} from "@/api/kubernetes-traffic";

const REFRESH_OPTIONS_MS = [10_000, 30_000] as const;
const TABLE_LIMIT = 50;

export function useK8sTrafficData() {
  const k8sStore = useKubernetesStore();
  const appStore = useAppStore();

  // ── Filters / controls ──────────────────────────────────────────────────────
  // The active cluster is owned by the shared kubernetes store (loadClusters()
  // auto-selects the first real cluster). A hardcoded placeholder id here meant
  // every traffic query filtered on a non-existent cluster and returned empty.
  const { selectedClusterId: clusterId } = storeToRefs(k8sStore);
  // The global time picker drives the query window; without it the backend fell
  // back to its 15-minute default and ignored the picker entirely.
  const { globalTimeRange } = storeToRefs(appStore);
  const namespace = ref<string | null>(null);
  const refreshMs = ref<number>(REFRESH_OPTIONS_MS[0]);

  const timeWindow = () => ({
    from: new Date(globalTimeRange.value.start).toISOString(),
    to: new Date(globalTimeRange.value.end).toISOString(),
  });

  // ── Data ────────────────────────────────────────────────────────────────────
  const loading = ref(false);
  const overview = ref<TrafficOverview | null>(null);
  const sources = ref<TrafficSources | null>(null);
  const flows = ref<TrafficFlow[]>([]);
  const flowsTotal = ref(0);
  const paths = ref<TrafficPath[]>([]);
  const dns = ref<TrafficDns[]>([]);
  const drops = ref<TrafficDrop[]>([]);

  const namespaceOptions = computed(() => {
    const set = new Set<string>();
    flows.value.forEach((f) => {
      set.add(f.srcNamespace);
      set.add(f.dstNamespace);
    });
    return [...set]
      .sort()
      .map((ns) => ({ label: ns, value: ns }));
  });

  // ── Stat row (8 cards, real data with safe fallback) ────────────────────────
  const topTalker = computed(() => overview.value?.topTalkers?.[0] ?? null);

  const stats = computed(() => {
    const s = overview.value?.summary;
    return {
      totalFlows: s?.totalFlows ?? flows.value.length,
      requestRate: s?.requestRate ?? 0,
      errorRate: s?.errorRate ?? 0,
      droppedFlows:
        s?.droppedFlows ?? drops.value.reduce((a, d) => a + d.count, 0),
      activeSource: s?.activeSource ?? sources.value?.active ?? "none",
      servicePairs: s?.servicePairs ?? flows.value.length,
      dnsQueries: s?.dnsQueries ?? dns.value.reduce((a, d) => a + d.count, 0),
      topTalker: topTalker.value?.workload ?? "—",
      topTalkerRate: topTalker.value?.requestRate ?? 0,
    };
  });

  const hasActiveSource = computed(() => {
    const a = sources.value?.active ?? "";
    return a !== "" && a.toLowerCase() !== "none";
  });

  // A single failing endpoint must NEVER blank the page. Each fetch is isolated
  // so a reject (401/404/500, network error) falls back to empty data — the
  // section then renders its own empty state instead of throwing an unhandled
  // rejection that aborts the whole batch and leaves every panel stuck.
  async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
      return await fn();
    } catch {
      return fallback;
    }
  }

  // ── Fetch ────────────────────────────────────────────────────────────────────
  async function load(silent = false): Promise<void> {
    if (!clusterId.value) return; // no cluster selected yet
    if (!silent) loading.value = true;
    try {
      // Prime with ONE request first. If the access token is stale this single
      // 401 becomes the sole single-flight refresh leader and completes; the
      // remaining calls then run in parallel against the already-refreshed
      // token. Firing all six at once made them 401 simultaneously — one became
      // the refresh leader while the rest parked as subscribers whose retries
      // never resolved, so every panel but Sources hung on "No Data".
      const win = timeWindow();
      const cid = clusterId.value;
      const ov = await safe(
        () => getTrafficOverview({ clusterId: cid, ...win }),
        null,
      );
      const [src, fl, tp, dn, dr] = await Promise.all([
        safe(() => getTrafficSources(cid), null),
        safe(
          () =>
            getTrafficFlows({
              clusterId: cid,
              namespace: namespace.value ?? undefined,
              limit: TABLE_LIMIT,
              ...win,
            }),
          { items: [], total: 0 } as TrafficFlowsResponse,
        ),
        safe(() => getTrafficTopPaths({ clusterId: cid, limit: TABLE_LIMIT, ...win }), {
          items: [],
        }),
        safe(() => getTrafficDns({ clusterId: cid, limit: TABLE_LIMIT, ...win }), {
          items: [],
        }),
        safe(() => getTrafficDrops({ clusterId: cid, limit: TABLE_LIMIT, ...win }), {
          items: [],
        }),
      ]);
      overview.value = ov;
      sources.value = src;
      flows.value = fl.items;
      flowsTotal.value = fl.total;
      paths.value = tp.items;
      dns.value = dn.items;
      drops.value = dr.items;
    } finally {
      if (!silent) loading.value = false;
    }
  }

  // Re-fetch on filter changes and whenever the global time window changes.
  watch([clusterId, namespace, globalTimeRange], () => void load(), { deep: true });

  // ── Polling ───────────────────────────────────────────────────────────────────
  // Poll cadence is driven by the GLOBAL topbar auto-refresh dropdown
  // (appStore.refreshInterval, ms; 0 = off), not a page-local hardcoded value.
  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer(): void {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void load(true), appStore.refreshInterval);
    }
  }
  watch(() => appStore.refreshInterval, () => startTimer());

  onMounted(async () => {
    // If a cluster is already selected, fetch directly; otherwise loadClusters()
    // sets selectedClusterId and the clusterId watcher above drives the initial
    // load — avoiding a double fetch (two concurrent 6-request batches otherwise
    // collide on the single-flight token refresh and leave requests hanging).
    if (clusterId.value) void load();
    else await k8sStore.loadClusters();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });

  return {
    // controls
    clusterId,
    namespace,
    refreshMs,
    namespaceOptions,
    // data
    loading,
    overview,
    sources,
    flows,
    flowsTotal,
    paths,
    dns,
    drops,
    stats,
    hasActiveSource,
    // actions
    load,
  };
}

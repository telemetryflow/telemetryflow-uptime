// =============================================================================
// Composable — Kubernetes Topology Explorer data + state (Wave 1)
// Owns all state, fetch, filters, polling and drawer wiring for topology.vue.
// =============================================================================
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useLayoutStore } from "@/platform/stores/layout";
import { useKubernetesStore, useAppStore } from "@/store";
import { useResourceEvents } from "@/composables/useResourceEvents";
import type { TimeSeriesData } from "@/composables/useKubernetesData";
import {
  getTopology,
  getRelationships,
  type TopologyResponse,
  type TopologyNode,
  type TopologyEdge,
  type TopologyEdgeType,
  type TopologyViewMode,
  type TopologyRelationships,
} from "@/api/kubernetes-topology";

// Node kinds that have real CPU/Memory time-series in the shared K8s store.
// Any other kind (Deployment, Service, Ingress, ConfigMap, …) has no metric
// source → the drawer renders a TfoEmptyState instead of fabricating numbers.
const METRIC_SUPPORTED_KINDS = new Set(["Node", "Pod", "Namespace"]);

// Edge types that carry live REQUEST TRAFFIC (Coroot-style request path):
// Ingress→Service (routes-to), Service→workload (exposes) and Service→Pod
// endpoints (uses). Everything else (manages / configures / protects) is a
// STRUCTURAL ownership/config/policy edge that only the resource "View" mode
// surfaces. This split is what makes View vs Traffic mode genuinely different
// — it is driven entirely by the real edge `type`, never a fabricated metric.
const TRAFFIC_EDGE_TYPES = new Set<TopologyEdgeType>([
  "routes-to",
  "exposes",
  "uses",
]);

export function useK8sTopologyData() {
  const layoutStore = useLayoutStore();
  const k8sStore = useKubernetesStore();
  const appStore = useAppStore();

  // ── Filters / controls ────────────────────────────────────────────────────
  // The active cluster is owned by the shared kubernetes store (loadClusters()
  // auto-selects the first real cluster). Using a hardcoded placeholder id here
  // meant every topology query filtered on a non-existent cluster and returned
  // an empty graph ("No topology data").
  const {
    selectedClusterId: clusterId,
    nodeMetricsCpu,
    nodeMetricsMemory,
    cpuByPod,
    memoryByPod,
    cpuByNamespace,
    memoryByNamespace,
  } = storeToRefs(k8sStore);
  const viewMode = ref<TopologyViewMode>("resources");
  const selectedNamespaces = ref<string[]>([]);
  const showPolicyEffect = ref<boolean>(true);
  const kindFilter = ref<string[]>([]);
  // Scope the graph to one or more specific Services (Coroot-style "detail to a
  // service"): when set, only the selected Service nodes + everything in their
  // connected subgraph (the app they front) stay visible.
  const serviceFilter = ref<string[]>([]);

  // ── Data ──────────────────────────────────────────────────────────────────
  const loading = ref(false);
  const snapshot = ref<TopologyResponse["snapshot"] | null>(null);
  const nodes = ref<TopologyNode[]>([]);
  const edges = ref<TopologyEdge[]>([]);

  // ── Drawer ────────────────────────────────────────────────────────────────
  const selectedNode = ref<TopologyNode | null>(null);
  const relationships = ref<TopologyRelationships | null>(null);
  const relationshipsLoading = ref(false);

  // Resource events for the open node (self-handles empty in ResourceEventsSection).
  const {
    events: nodeEvents,
    loading: nodeEventsLoading,
    fetchK8sEvents: fetchNodeEvents,
    clearEvents: clearNodeEvents,
  } = useResourceEvents();

  // Whether the open node kind has a real CPU/Memory metric source.
  const nodeMetricsSupported = computed(
    () => !!selectedNode.value && METRIC_SUPPORTED_KINDS.has(selectedNode.value.kind),
  );

  // Match a store series to the open node by exact series name.
  function matchSeries(series: TimeSeriesData[], name: string): TimeSeriesData[] {
    const found = series.find((s) => s.name === name);
    return found ? [found] : [];
  }

  // CPU series for the open node, resolved from the store by kind.
  // Node → nodeMetricsCpu, Pod → cpuByPod, Namespace → cpuByNamespace.
  // Unsupported kinds return [] so the drawer shows an empty-state (no fake data).
  const nodeCpuSeries = computed<TimeSeriesData[]>(() => {
    const n = selectedNode.value;
    if (!n) return [];
    if (n.kind === "Node") return matchSeries(nodeMetricsCpu.value, n.name);
    if (n.kind === "Pod") return matchSeries(cpuByPod.value, n.name);
    if (n.kind === "Namespace") return matchSeries(cpuByNamespace.value, n.name);
    return [];
  });

  const nodeMemorySeries = computed<TimeSeriesData[]>(() => {
    const n = selectedNode.value;
    if (!n) return [];
    if (n.kind === "Node") return matchSeries(nodeMetricsMemory.value, n.name);
    if (n.kind === "Pod") return matchSeries(memoryByPod.value, n.name);
    if (n.kind === "Namespace") return matchSeries(memoryByNamespace.value, n.name);
    return [];
  });

  // Real Kubernetes namespaces present in the topology (not mock env names).
  const namespaceOptions = computed(() => {
    const set = new Set(
      nodes.value.map((n) => n.namespace).filter((ns): ns is string => !!ns),
    );
    return [...set].sort().map((ns) => ({ label: ns, value: ns }));
  });

  const kindOptions = computed(() => {
    const kinds = [...new Set(nodes.value.map((n) => n.kind))].sort();
    return kinds.map((k) => ({ label: k, value: k }));
  });

  // Real Services present in the topology, for the service scope dropdown.
  const serviceOptions = computed(() =>
    nodes.value
      .filter((n) => n.kind === "Service")
      .map((n) => ({
        label: n.namespace ? `${n.namespace}/${n.name}` : n.name,
        value: n.id,
      }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  );

  // ── Mode layer (View = structure · Traffic = request path) ─────────────────
  // Traffic mode keeps ONLY the traffic-carrying edges and the nodes they
  // connect, so the same snapshot renders as a sparse request-path graph;
  // resource "View" mode keeps the full structure (every node + ownership /
  // config / policy edge). No metrics are invented — the difference is purely
  // which real edges/nodes are shown.
  const modeEdges = computed<TopologyEdge[]>(() =>
    viewMode.value === "traffic"
      ? edges.value.filter((e) => TRAFFIC_EDGE_TYPES.has(e.type))
      : edges.value,
  );
  const modeNodes = computed<TopologyNode[]>(() => {
    if (viewMode.value !== "traffic") return nodes.value;
    const connected = new Set<string>();
    for (const e of modeEdges.value) {
      connected.add(e.source);
      connected.add(e.target);
    }
    return nodes.value.filter((n) => connected.has(n.id));
  });

  // Node ids kept when the service scope is active: the selected Service nodes
  // plus every node in their connected subgraph (BFS over undirected edges), so
  // the graph shows only that service and the resources it fronts/talks to.
  // BFS runs over the CURRENT mode's edges so scope respects View vs Traffic.
  const scopedNodeIds = computed<Set<string> | null>(() => {
    if (!serviceFilter.value.length) return null;
    const adj = new Map<string, string[]>();
    const link = (a: string, b: string) => {
      const list = adj.get(a);
      if (list) list.push(b);
      else adj.set(a, [b]);
    };
    for (const e of modeEdges.value) {
      link(e.source, e.target);
      link(e.target, e.source);
    }
    const seen = new Set<string>(serviceFilter.value);
    const queue = [...serviceFilter.value];
    while (queue.length) {
      const cur = queue.shift() as string;
      for (const nb of adj.get(cur) ?? []) {
        if (!seen.has(nb)) {
          seen.add(nb);
          queue.push(nb);
        }
      }
    }
    return seen;
  });

  // Nodes/edges after mode → (client-side) service scope → kind filter. Edges
  // are always narrowed to the surviving node set so no dangling edge points at
  // a hidden node (and, conversely, correlated nodes keep their connecting
  // edges — that is what makes the graph read as related, not isolated).
  const visibleNodes = computed(() => {
    const scope = scopedNodeIds.value;
    return modeNodes.value.filter(
      (n) =>
        (!scope || scope.has(n.id)) &&
        (!kindFilter.value.length || kindFilter.value.includes(n.kind)),
    );
  });
  const visibleEdges = computed(() => {
    const ids = new Set(visibleNodes.value.map((n) => n.id));
    return modeEdges.value.filter(
      (e) => ids.has(e.source) && ids.has(e.target),
    );
  });

  // ── Stat row (8 cards, real data) ─────────────────────────────────────────
  const stats = computed(() => {
    // Reflect the ACTIVE mode's graph so the KPI row (node/edge/health counts)
    // visibly changes between View (full structure) and Traffic (request path).
    const mNodes = modeNodes.value;
    const mEdges = modeEdges.value;
    const byHealth = (h: string) =>
      mNodes.filter((n) => n.status === h).length;
    const namespaces = new Set(mNodes.map((n) => n.namespace));
    const unprotected = mEdges.filter(
      (e) => e.policyEffect === "unprotected",
    ).length;
    return {
      nodeCount: mNodes.length,
      edgeCount: mEdges.length,
      healthy: byHealth("healthy"),
      degraded: byHealth("degraded"),
      unhealthy: byHealth("unhealthy"),
      namespaces: namespaces.size,
      unprotectedEdges: unprotected,
      viewMode: viewMode.value,
      clusterId: clusterId.value,
    };
  });

  const requiresNamespaceFilter = computed(
    () => snapshot.value?.requiresNamespaceFilter ?? false,
  );
  const largeCluster = computed(() => snapshot.value?.largeCluster ?? false);

  // ── Fetch ─────────────────────────────────────────────────────────────────
  async function load(silent = false): Promise<void> {
    if (!clusterId.value) return; // no cluster selected yet
    if (!silent) loading.value = true;
    try {
      // NOTE: `showPolicyEffect` is a CLIENT-SIDE display toggle (color edges by
      // their policy verdict). It must NOT be sent as the backend `policyEffect`
      // query param — that param is an enum filter (allowed|blocked|unprotected),
      // and passing the boolean "true" made the API reject every request with
      // 400 ("policyEffect must be one of ..."), so the graph stayed empty.
      const res = await getTopology({
        clusterId: clusterId.value,
        namespace: selectedNamespaces.value,
        view: viewMode.value,
      });
      snapshot.value = res.snapshot;
      nodes.value = res.nodes;
      edges.value = res.edges;
      // Keep an OPEN detail drawer alive across any refresh (manual, filter
      // change, or apply): re-resolve the selected node from the fresh snapshot
      // by id so the panel updates in place, and NEVER null the selection here.
      // Nulling it (or leaving a stale reference the graph no longer contains)
      // is what made the drawer snap shut on refresh. If the node is gone from
      // the new snapshot we keep the last-known selection so the drawer stays
      // open until the user explicitly closes it.
      if (selectedNode.value) {
        const fresh = res.nodes.find((n) => n.id === selectedNode.value?.id);
        if (fresh) selectedNode.value = fresh;
      }
    } finally {
      if (!silent) loading.value = false;
    }
  }

  async function openNode(node: TopologyNode): Promise<void> {
    selectedNode.value = node;
    layoutStore.toggleDetailPanel(true);
    relationshipsLoading.value = true;
    relationships.value = null;
    clearNodeEvents();

    // Relationships drive the panel body (its `loading` gate), so fetch them
    // FIRST and on their own. Firing the metric/event fetches concurrently here
    // used to collide with this request on the shared single-flight token
    // refresh and leave `relationshipsLoading` stuck true (body skeleton never
    // resolved). Await relationships, then kick the non-blocking side fetches.
    try {
      relationships.value = await getRelationships({
        clusterId: clusterId.value,
        namespace: node.namespace,
        kind: node.kind,
        name: node.name,
      });
    } finally {
      relationshipsLoading.value = false;
    }

    // Populate the CPU/Memory series for the metric-bearing kinds. Guard so we
    // only fetch when the relevant store slice is empty (the polling `load` +
    // the store's own time-range watchers already keep these warm), avoiding
    // duplicate fetches. These are fire-and-forget: charts/events fill in as
    // they resolve, they never block the panel body.
    const cid = clusterId.value;
    if (cid) {
      if (node.kind === "Node" && !nodeMetricsCpu.value.length) {
        void k8sStore.fetchNodeMetrics(cid);
      } else if (
        (node.kind === "Pod" && !cpuByPod.value.length) ||
        (node.kind === "Namespace" && !cpuByNamespace.value.length)
      ) {
        void k8sStore.fetchOverview(cid);
      }

      // Kind-scoped events (other kinds: no fetch → empty timeline).
      if (node.kind === "Pod") {
        void fetchNodeEvents(cid, { pod: node.name, namespace: node.namespace });
      } else if (node.kind === "Node") {
        void fetchNodeEvents(cid, { node: node.name });
      } else if (node.kind === "Deployment") {
        void fetchNodeEvents(cid, { deployment: node.name, namespace: node.namespace });
      } else if (node.kind === "Namespace") {
        void fetchNodeEvents(cid, { namespace: node.name });
      }
    }
  }

  function closeNode(): void {
    layoutStore.toggleDetailPanel(false);
    selectedNode.value = null;
    relationships.value = null;
    clearNodeEvents();
  }

  function resetFilters(): void {
    selectedNamespaces.value = [];
    kindFilter.value = [];
    serviceFilter.value = [];
    viewMode.value = "resources";
    showPolicyEffect.value = true;
    void load();
  }

  // Re-fetch when the server-affecting controls change.
  watch([viewMode, selectedNamespaces, showPolicyEffect, clusterId], () => {
    void load();
  });

  // ── Polling ───────────────────────────────────────────────────────────────
  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer(): void {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      // Pause the background poll while a node detail drawer is OPEN. The poll
      // replaces nodes.value/edges.value, which feeds visibleNodes/visibleEdges →
      // TopologyGraphSection → TfoNodeGraph's deep watch(() => [props.nodes,
      // props.edges, …]) that runs rebuildLayout() on every tick, re-instantiating
      // the whole force graph under the user and disrupting the open selection.
      // Skipping the refresh while the drawer is open keeps the inspected node and
      // its panel stable; polling resumes automatically once the drawer is closed.
      timer = setInterval(() => {
        if (layoutStore.detailPanelOpen) return;
        void load(true);
      }, appStore.refreshInterval);
    }
  }
  onMounted(async () => {
    // Ensure the cluster inventory is loaded so a real cluster is selected
    // before the first fetch. If a cluster is already selected, fetch directly;
    // otherwise loadClusters() sets selectedClusterId and the clusterId watcher
    // above drives the initial load — avoiding a double fetch (two concurrent
    // request batches otherwise collide on the single-flight token refresh).
    if (clusterId.value) void load();
    else await k8sStore.loadClusters();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
    // Ensure the shared detail panel does not leak open across pages.
    layoutStore.toggleDetailPanel(false);
  });

  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    // controls
    clusterId,
    viewMode,
    selectedNamespaces,
    showPolicyEffect,
    kindFilter,
    serviceFilter,
    namespaceOptions,
    kindOptions,
    serviceOptions,
    // data
    loading,
    snapshot,
    nodes,
    edges,
    visibleNodes,
    visibleEdges,
    stats,
    requiresNamespaceFilter,
    largeCluster,
    // drawer
    selectedNode,
    relationships,
    relationshipsLoading,
    nodeMetricsSupported,
    nodeCpuSeries,
    nodeMemorySeries,
    nodeEvents,
    nodeEventsLoading,
    // actions
    load,
    openNode,
    closeNode,
    resetFilters,
  };
}

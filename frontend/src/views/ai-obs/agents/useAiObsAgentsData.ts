/**
 * useAiObsAgentsData — owns ALL state/data logic for the Agent Registry page.
 *
 *  - Fetches /api/v2/ai-obs/agents for the applied filter (status/kind/source)
 *  - Client-side free-text search over name/slug/owner
 *  - Detail drawer state (selected agent + open/close via the layout store)
 *  - Global auto-refresh wired to useAppStore().refreshInterval
 *
 * Everything derived here comes from REAL responses (or the api-client mock in
 * mock mode) — no fabrication in the view layer.
 */
import { computed, ref, onMounted, onUnmounted, watch } from "vue";
import { useAppStore } from "@/store";
import { useLayoutStore } from "@/platform/stores/layout";
import {
  aiObsMonitorsApi,
  type RegisteredAgent,
} from "@/api/ai-obs-monitors";

export const AGENT_STATUS_OPTIONS = [
  { labelKey: "aiObsAgents.filter.statusAll", value: "" },
  { labelKey: "aiObsAgents.status.active", value: "active" },
  { labelKey: "aiObsAgents.status.inactive", value: "inactive" },
  { labelKey: "aiObsAgents.status.paused", value: "paused" },
] as const;

export const AGENT_KIND_OPTIONS = [
  { labelKey: "aiObsAgents.filter.kindAll", value: "" },
  { labelKey: "aiObsAgents.kind.agent", value: "agent" },
  { labelKey: "aiObsAgents.kind.chain", value: "chain" },
  { labelKey: "aiObsAgents.kind.assistant", value: "assistant" },
  { labelKey: "aiObsAgents.kind.session", value: "session" },
] as const;

export const AGENT_SOURCE_OPTIONS = [
  { labelKey: "aiObsAgents.filter.sourceAll", value: "" },
  { labelKey: "aiObsAgents.source.firstParty", value: "first_party" },
  { labelKey: "aiObsAgents.source.thirdParty", value: "third_party" },
  { labelKey: "aiObsAgents.source.external", value: "external" },
] as const;

export interface AgentsFilterState {
  status: string;
  agentKind: string;
  source: string;
  search: string;
}

function emptyFilter(): AgentsFilterState {
  return { status: "", agentKind: "", source: "", search: "" };
}

export function useAiObsAgentsData() {
  const appStore = useAppStore();
  const layoutStore = useLayoutStore();

  const loading = ref(false);
  const agents = ref<RegisteredAgent[]>([]);
  const selectedAgent = ref<RegisteredAgent | null>(null);

  const appliedFilter = ref<AgentsFilterState>(emptyFilter());
  const draftFilter = ref<AgentsFilterState>(emptyFilter());

  // Free-text search is applied client-side; status/kind/source hit the API.
  const filteredAgents = computed(() => {
    const q = appliedFilter.value.search.trim().toLowerCase();
    if (!q) return agents.value;
    return agents.value.filter((a) => {
      const hay = `${a.name} ${a.slug} ${a.owner ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  });

  // ── Stat row (4 cards, real data) ────────────────────────────────────────────
  const stats = computed(() => {
    const list = agents.value;
    return {
      total: list.length,
      active: list.filter((a) => a.status === "active").length,
      inactive: list.filter((a) => a.status !== "active").length,
      firstParty: list.filter((a) => a.source === "first_party").length,
    };
  });

  async function refresh() {
    loading.value = true;
    try {
      agents.value = await aiObsMonitorsApi.listAgents({
        status: appliedFilter.value.status || undefined,
        agentKind: appliedFilter.value.agentKind || undefined,
        source: appliedFilter.value.source || undefined,
        limit: 200,
      });
    } finally {
      loading.value = false;
    }
  }

  function updateFilter(next: Partial<AgentsFilterState>) {
    draftFilter.value = { ...draftFilter.value, ...next };
  }
  function applyFilters() {
    appliedFilter.value = { ...draftFilter.value };
    void refresh();
  }
  function resetFilters() {
    draftFilter.value = emptyFilter();
    appliedFilter.value = emptyFilter();
    void refresh();
  }

  function openAgent(agent: RegisteredAgent) {
    selectedAgent.value = agent;
    layoutStore.toggleDetailPanel(true);
  }
  function closeAgent() {
    layoutStore.toggleDetailPanel(false);
  }

  // ── Global auto-refresh ────────────────────────────────────────────────────────
  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void refresh(), appStore.refreshInterval);
    }
  }

  onMounted(() => {
    void refresh();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, startTimer);

  return {
    loading,
    agents,
    filteredAgents,
    selectedAgent,
    stats,
    draftFilter,
    updateFilter,
    applyFilters,
    resetFilters,
    openAgent,
    closeAgent,
    refresh,
  };
}

import { onMounted, onUnmounted, ref, computed, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { useAppStore, useAgentStore } from "@/store";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { formatBytes } from "@/utils/format";
import type { AgentInfo } from "@/types/agent";

// Fallback lookback window applied when the agent's last-seen moment falls
// outside the current global time range, so the logs land on the period the
// agent was actually reporting (1h back, +5m forward buffer around lastSeen).
const AGENT_LOGS_LOOKBACK_MS = 60 * 60 * 1000;
const AGENT_LOGS_FORWARD_BUFFER_MS = 5 * 60 * 1000;

// Colorful cycling palette for applied-filter status badges.
const filterBadgeVariants = [
  "info",
  "success",
  "warning",
  "error",
  "new",
] as const;

/**
 * Owns ALL Agent Monitoring page state: stat panels, filters, search, the
 * filtered agent list, auto-refresh lifecycle, the detail panel, and the
 * "view logs" navigation. `index.vue` is a thin orchestrator over this.
 */
export function useAgentData() {
  const router = useRouter();
  const { t } = useI18n();

  const appStore = useAppStore();
  const agentStore = useAgentStore();

  // StatPanel configurations from registry (AGT20001-AGT20004)
  // Uses filtered getters so stat cards respond to active filters
  const statCardsRow1 = useStatPanelsFromRegistry(
    ["AGT20001", "AGT20002", "AGT20003", "AGT20004"],
    {
      AGT20001: computed(() => agentStore.filteredAgentCount),
      AGT20002: computed(() => agentStore.filteredOnlineAgents),
      AGT20003: computed(() => agentStore.filteredWarningAgents),
      AGT20004: computed(() => agentStore.filteredOfflineAgents),
    },
    undefined,
    { sizeOverride: "default" },
  );

  // StatPanel configurations from registry (AGT20005-AGT20008)
  const statCardsRow2 = useStatPanelsFromRegistry(
    ["AGT20005", "AGT20006", "AGT20007", "AGT20008"],
    {
      AGT20005: computed(() => agentStore.filteredAvgCPUUsage.toFixed(1)),
      AGT20006: computed(() => agentStore.filteredAvgMemoryUsage.toFixed(1)),
      AGT20007: computed(() => agentStore.filteredTotalCPU),
      AGT20008: computed(() => formatBytes(agentStore.filteredTotalMemory)),
    },
    undefined,
    { sizeOverride: "default" },
  );

  // Search query
  const searchQuery = ref("");

  // Provider filter
  const selectedProvider = computed({
    get: () => agentStore.selectedProvider,
    set: (val) => agentStore.setProvider(val),
  });

  const providerOptions = computed(() =>
    agentStore.providers.map((p) => ({ label: p.toUpperCase(), value: p })),
  );

  // Region filter
  const selectedRegion = computed({
    get: () => agentStore.selectedRegion,
    set: (val) => agentStore.setRegion(val),
  });

  const regionOptions = computed(() =>
    agentStore.regions.map((r) => ({ label: r, value: r })),
  );

  // Status filter
  const selectedStatus = computed({
    get: () => agentStore.selectedStatus,
    set: (val) => agentStore.setStatus(val),
  });

  const statusOptions = computed(() =>
    agentStore.availableStatuses.map((status) => ({
      label: status.charAt(0).toUpperCase() + status.slice(1),
      value: status,
    })),
  );

  // OS filter
  const selectedOS = computed({
    get: () => agentStore.selectedOS,
    set: (val) => agentStore.setOS(val),
  });

  const osOptions = computed(() =>
    agentStore.availableOS.map((os) => ({ label: os, value: os })),
  );

  // Tag filter
  const selectedTag = computed({
    get: () => agentStore.selectedTag,
    set: (val) => agentStore.setTag(val),
  });

  const tagOptions = computed(() =>
    agentStore.availableTags.map((tag) => ({ label: tag, value: tag })),
  );

  // Instance Type filter
  const selectedInstanceType = computed({
    get: () => agentStore.selectedInstanceType,
    set: (val) => agentStore.setInstanceType(val),
  });

  const instanceTypeOptions = computed(() =>
    agentStore.instanceTypes.map((type) => ({ label: type, value: type })),
  );

  // Role filter (K8s Node vs VM)
  const selectedRole = computed({
    get: () => agentStore.selectedRole,
    set: (val) => agentStore.setRole(val),
  });

  const roleOptions = computed(() => [
    { label: t("monitoring.agent.roleK8sNode"), value: "k8s-node" },
    { label: t("monitoring.agent.roleVm"), value: "vm" },
  ]);

  const selectedVM = computed({
    get: () => agentStore.selectedVMFilter,
    set: (val) => agentStore.setVMFilter(val),
  });

  const vmOptions = computed(() =>
    agentStore.vmNames.map((name) => ({ label: name, value: name })),
  );

  const appliedFilterLabels = computed(() => {
    const labels: string[] = [];
    if (selectedProvider.value.length)
      labels.push(selectedProvider.value.map((v) => v.toUpperCase()).join(", "));
    if (selectedRegion.value.length)
      labels.push(selectedRegion.value.join(", "));
    if (selectedStatus.value.length)
      labels.push(selectedStatus.value.join(", "));
    if (selectedOS.value.length) labels.push(selectedOS.value.join(", "));
    if (selectedTag.value.length) labels.push(selectedTag.value.join(", "));
    if (selectedInstanceType.value.length)
      labels.push(selectedInstanceType.value.join(", "));
    if (selectedRole.value.length)
      labels.push(
        selectedRole.value
          .map((r) =>
            r === "k8s-node"
              ? t("monitoring.agent.roleK8sNode")
              : t("monitoring.agent.roleVm"),
          )
          .join(", "),
      );
    return labels;
  });

  // Apply filters
  function applyFilters() {
    // Filters are already reactive, just refresh data
    agentStore.refreshData();
  }

  // Reset filters
  function resetFilters() {
    agentStore.resetAllFilters();
  }

  // Filtered agents
  const filteredAgents = computed(() => {
    if (!searchQuery.value) return agentStore.filteredAgents;
    const query = searchQuery.value.toLowerCase();
    return agentStore.filteredAgents.filter(
      (agent) =>
        agent.name.toLowerCase().includes(query) ||
        agent.systemInfo.hostname.toLowerCase().includes(query) ||
        agent.systemInfo.platform.toLowerCase().includes(query) ||
        agent.status.toLowerCase().includes(query),
    );
  });

  // Auto-refresh timer driven by the global refresh interval
  let refreshTimer: ReturnType<typeof setInterval> | null = null;
  function startRefreshTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(() => {
        agentStore.fetchAgents();
      }, appStore.refreshInterval);
    }
  }

  // Fetch agents on mount + start auto-refresh
  onMounted(() => {
    agentStore.fetchAgents();
    startRefreshTimer();
  });

  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });

  watch(
    () => appStore.globalTimeRange,
    () => {
      agentStore.fetchAgents();
    },
    { deep: true },
  );

  // Restart the timer whenever the refresh interval changes
  watch(
    () => appStore.refreshInterval,
    () => startRefreshTimer(),
  );

  // Selected agent for detail view
  const selectedAgent = ref<AgentInfo | null>(null);
  const showDetailPanel = ref(false);

  function viewAgentDetail(agent: AgentInfo) {
    selectedAgent.value = agent;
    showDetailPanel.value = true;
  }

  /**
   * Resolve the agent's OTEL service.name from its metadata, falling back to the
   * display name when the platform did not report an explicit service name.
   */
  function resolveAgentServiceName(agent: AgentInfo): string {
    const fromLabels =
      agent.labels?.["service.name"] ?? agent.labels?.["service_name"];
    if (typeof fromLabels === "string" && fromLabels.trim()) {
      return fromLabels.trim();
    }
    const fromConfig = agent.config?.["service_name"];
    if (typeof fromConfig === "string" && fromConfig.trim()) {
      return fromConfig.trim();
    }
    return agent.name;
  }

  function handleViewLogs() {
    const agent = selectedAgent.value;
    if (!agent) return;
    showDetailPanel.value = false;

    // Build the TFQL query from the agent's REAL identity: always constrain by
    // service name, and add the host term only when a distinct real hostname is
    // available (the display name is often the hostname, so avoid duplicating it).
    const serviceName = resolveAgentServiceName(agent);
    const hostname = agent.systemInfo?.hostname?.trim() || "";

    const terms = [`resource.service.name:"${serviceName}"`];
    if (hostname && hostname !== serviceName) {
      terms.push(`resource.host.name:"${hostname}"`);
    }
    const q = terms.join(" AND ");

    // Time range: the logs page reads appStore.globalTimeRange on mount, so if the
    // agent's last-seen moment is outside the current shared range, retarget that
    // range to a window around lastSeen before navigating.
    const { start, end } = appStore.globalTimeRange;
    const lastSeen = agent.lastSeen;
    if (lastSeen && (lastSeen < start || lastSeen > end)) {
      appStore.setTimeRange(
        lastSeen - AGENT_LOGS_LOOKBACK_MS,
        lastSeen + AGENT_LOGS_FORWARD_BUFFER_MS,
      );
    }

    router.push({ name: "Logs", query: { q } });
  }

  function handleRowClick(row: AgentInfo) {
    viewAgentDetail(row);
  }

  return {
    // stores (template reads counts + loading)
    appStore,
    agentStore,
    // stat panels
    statCardsRow1,
    statCardsRow2,
    // search + filters
    searchQuery,
    selectedProvider,
    providerOptions,
    selectedRegion,
    regionOptions,
    selectedStatus,
    statusOptions,
    selectedOS,
    osOptions,
    selectedTag,
    tagOptions,
    selectedInstanceType,
    instanceTypeOptions,
    selectedRole,
    roleOptions,
    selectedVM,
    vmOptions,
    appliedFilterLabels,
    filterBadgeVariants,
    applyFilters,
    resetFilters,
    // list
    filteredAgents,
    // detail panel
    selectedAgent,
    showDetailPanel,
    viewAgentDetail,
    handleViewLogs,
    handleRowClick,
  };
}

// Shared composable backing the infra VM metric list pages (CPU / RAM / Storage /
// Network). Mirrors the Agent Monitoring data pattern: owns store wiring, the
// stat-panel configs, filter proxies + options, fetch/refresh lifecycle, search,
// export, and the detail-panel state — so each page's index.vue stays a thin
// orchestrator. Per-metric bits (stat rows, columns, titles) are injected via the
// `config` argument.
import { computed, onMounted, onUnmounted, ref, watch, type Ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { useInfraStore, useAppStore } from "@/store";
import type { InfraVirtualMachine } from "@/types/agent";
import type { StatPanelConfig } from "@/utils";
import { exportToCSV, exportToJSON, getExportFilename } from "@/utils/export";

/** The app store's global time range shape (narrower than the full TimeRange). */
type GlobalTimeRange = { start: number; end: number };

export interface InfraMetricConfig {
  /** Export/file slug, e.g. "vm-cpu-monitoring". */
  exportSlug: string;
  /** Builds the stat-panel rows from the live metric getters. */
  statCards: (ctx: InfraMetricContext) => StatPanelConfig[];
}

export interface InfraMetricContext {
  timeRange: Ref<GlobalTimeRange>;
  runningVMs: Ref<InfraVirtualMachine[]>;
}

export function useInfraMetricData(config: InfraMetricConfig) {
  const { t } = useI18n();
  const router = useRouter();
  const infraStore = useInfraStore();
  const appStore = useAppStore();

  const timeRange = computed(() => appStore.globalTimeRange);
  const runningVMs = computed(() =>
    infraStore.filteredVMs.filter((vm) => vm.status === "running"),
  );

  // ── Stat panels (per-metric definition injected) ──
  const statCards = computed<StatPanelConfig[]>(() =>
    config.statCards({ timeRange, runningVMs }),
  );

  // ── Fetch + auto-refresh lifecycle (mirrors Agent) ──
  onMounted(() => infraStore.fetchVirtualMachines());
  watch(
    () => appStore.globalTimeRange,
    () => infraStore.fetchVirtualMachines(),
    { deep: true },
  );

  let refreshTimer: ReturnType<typeof setInterval> | null = null;
  function startRefreshTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(
        () => infraStore.fetchVirtualMachines(),
        appStore.refreshInterval,
      );
    }
  }
  onMounted(startRefreshTimer);
  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });
  watch(() => appStore.refreshInterval, startRefreshTimer);

  const refreshing = ref(false);
  async function handleRefresh() {
    refreshing.value = true;
    await infraStore.refreshData();
    setTimeout(() => (refreshing.value = false), 500);
  }

  // ── Export ──
  function handleExportCSV() {
    exportToCSV(infraStore.filteredVMs, getExportFilename(config.exportSlug));
  }
  function handleExportJSON() {
    exportToJSON(infraStore.filteredVMs, getExportFilename(config.exportSlug));
  }

  // ── Search (client-side over the store-filtered VMs) ──
  const searchQuery = ref("");
  const filteredData = computed(() => {
    if (!searchQuery.value) return infraStore.filteredVMs;
    const q = searchQuery.value.toLowerCase();
    return infraStore.filteredVMs.filter(
      (vm) =>
        vm.name.toLowerCase().includes(q) ||
        (vm.privateIp && vm.privateIp.toLowerCase().includes(q)) ||
        (vm.publicIp && vm.publicIp.toLowerCase().includes(q)) ||
        vm.provider.toLowerCase().includes(q) ||
        vm.region.toLowerCase().includes(q),
    );
  });

  // ── Detail panel ──
  const detailVM = ref<InfraVirtualMachine | null>(null);
  const showDetailPanel = ref(false);
  function handleRowClick(vm: InfraVirtualMachine) {
    detailVM.value = vm;
    showDetailPanel.value = true;
  }
  function handleViewLogs() {
    if (!detailVM.value) return;
    showDetailPanel.value = false;
    // Navigate by route NAME, not path: the legacy `/logs` path record is a
    // plain string redirect to `/signals/logs`, which DROPS the query params —
    // so `{ path: "/logs", query: { vm } }` lands on Logs Discover with no
    // filter. Targeting `name: "Logs"` goes straight to the real route with the
    // thrown `?vm=` intact (mirrors the working Agent → Logs jump).
    router.push({ name: "Logs", query: { vm: detailVM.value.name } });
  }

  // ── Filter proxies + options (store-backed) ──
  const selectedProvider = computed({
    get: () => infraStore.selectedProvider,
    set: (v) => infraStore.setProvider(v),
  });
  const selectedRegion = computed({
    get: () => infraStore.selectedRegion,
    set: (v) => infraStore.setRegion(v),
  });
  const selectedInstanceType = computed({
    get: () => infraStore.selectedInstanceType,
    set: (v) => infraStore.setInstanceType(v),
  });
  const selectedStatus = computed({
    get: () => infraStore.selectedStatus,
    set: (v) => infraStore.setStatus(v),
  });
  const selectedRole = computed({
    get: () => infraStore.selectedRole,
    set: (v) => infraStore.setRole(v),
  });
  const selectedVM = computed({
    get: () => infraStore.selectedVMFilter,
    set: (v) => infraStore.setVMFilter(v),
  });

  const providerOptions = computed(() =>
    infraStore.providers.map((p) => ({ label: p.toUpperCase(), value: p })),
  );
  const regionOptions = computed(() =>
    infraStore.regions.map((r) => ({ label: r, value: r })),
  );
  const instanceTypeOptions = computed(() =>
    infraStore.instanceTypes.map((t) => ({ label: t, value: t })),
  );
  const statusOptions = computed(() =>
    infraStore.availableStatuses.map((s) => ({
      label: s.charAt(0).toUpperCase() + s.slice(1),
      value: s,
    })),
  );
  const roleOptions = computed(() => [
    { label: t("monitoring.infra.filter.roleK8sNode"), value: "k8s-node" },
    { label: t("monitoring.infra.filter.roleVm"), value: "vm" },
  ]);
  const vmOptions = computed(() =>
    infraStore.vmNames.map((name) => ({ label: name, value: name })),
  );

  const appliedFilterLabels = computed(() => {
    const labels: string[] = [];
    if (selectedProvider.value.length > 0)
      labels.push(selectedProvider.value.map((v) => v.toUpperCase()).join(", "));
    if (selectedRegion.value.length > 0)
      labels.push(selectedRegion.value.join(", "));
    if (selectedStatus.value.length > 0)
      labels.push(selectedStatus.value.join(", "));
    if (selectedInstanceType.value.length > 0)
      labels.push(selectedInstanceType.value.join(", "));
    if (selectedRole.value.length > 0)
      labels.push(
        selectedRole.value
          .map((r) => (r === "k8s-node" ? t("monitoring.infra.filter.roleK8sNode") : t("monitoring.infra.filter.roleVm")))
          .join(", "),
      );
    if (selectedVM.value.length > 0) labels.push(selectedVM.value.join(", "));
    return labels;
  });

  function applyFilters() {
    handleRefresh();
  }
  function resetFilters() {
    infraStore.resetAllFilters();
  }

  return {
    infraStore,
    timeRange,
    runningVMs,
    statCards,
    refreshing,
    handleRefresh,
    handleExportCSV,
    handleExportJSON,
    searchQuery,
    filteredData,
    detailVM,
    showDetailPanel,
    handleRowClick,
    handleViewLogs,
    selectedProvider,
    selectedRegion,
    selectedInstanceType,
    selectedStatus,
    selectedRole,
    selectedVM,
    providerOptions,
    regionOptions,
    instanceTypeOptions,
    statusOptions,
    roleOptions,
    vmOptions,
    appliedFilterLabels,
    applyFilters,
    resetFilters,
  };
}

/** Colorful cycling palette for applied-filter status badges (shared). */
export const INFRA_FILTER_BADGE_VARIANTS = [
  "info",
  "success",
  "warning",
  "error",
  "new",
] as const;

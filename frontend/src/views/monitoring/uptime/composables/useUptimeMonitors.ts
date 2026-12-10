/**
 * useUptimeMonitors — Core data layer for the Uptime monitoring page.
 *
 * Owns:
 *  - Monitor list state (monitors, loading, total, page, pageSize, dataVersion)
 *  - Grouping mode + the computed MonitorTreeNode hierarchy (domain / subdomain
 *    / endpoint / environment) plus the URL helpers and aggregation logic
 *  - Filter-triggered fetch handlers (handleSearch, handleResetFilters) and
 *    pagination handlers (handlePageChange, handlePageSizeChange)
 *  - Auto-refresh timer driven by the global refresh interval (+ global time
 *    range + grouping mode watches)
 *  - Status-page association map (monitorId → linked StatusPage[])
 *  - Selection state for the detail drawer (selectedMonitor, showDetailDrawer)
 *  - Form modal state (showFormModal, editingMonitor) and the create/edit save
 *    handler
 *  - Lifecycle actions: pause / resume / delete / view logs / CSV / JSON export
 *
 * The composable accepts the filter refs (owned by `useUptimeFilters`) and a
 * list of extra refresh callbacks so other composables (e.g. `useUptimeStats`
 * with its SSL summary) can hook into the same polling tick.
 */

import {
  ref,
  computed,
  onMounted,
  onUnmounted,
  watch,
  nextTick,
  type Ref,
  type ComputedRef,
} from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { getApiErrorMessage } from "@/utils/api-error";
import { useMessage } from "naive-ui";
import { exportToCSV, exportToJSON, getExportFilename } from "@/utils/export";
import { uptimeApi } from "@/api/uptime";
import { statusPageApi } from "@/api/statuspage";
import type { StatusPage } from "@/types/statuspage";
import type {
  Monitor,
  MonitorType,
  MonitorStatus,
  CreateMonitorRequest,
  UpdateMonitorRequest,
  ListMonitorsQuery,
} from "@/types/uptime";
import { useAppStore } from "@/store";

// ==================== TYPES ====================

/**
 * Tree node type for grouped monitors.
 * Level 1: Domain (telemetryflow.id) or Environment (Production)
 * Level 2: Subdomain (api.telemetryflow.id)
 * Level 3: Endpoint (/health)
 */
export interface MonitorTreeNode {
  id: string;
  name: string;
  url: string;
  type: MonitorType;
  status: MonitorStatus;
  level: "domain" | "subdomain" | "endpoint" | "environment";
  childCount?: number;
  avgUptime?: number;
  children?: MonitorTreeNode[];
  original?: Monitor;
  color?: string;
  icon?: string;
}

export type GroupingMode = "none" | "domain" | "environment";

export interface EnvironmentGroup {
  id: string;
  name: string;
  color: string;
  icon: string;
  monitorIds: string[];
}

export interface UseUptimeMonitorsOptions {
  searchQuery: Ref<string>;
  filterStatus: Ref<MonitorStatus | null>;
  filterType: Ref<MonitorType | null>;
  /** Extra callbacks invoked on every polling tick (e.g. SSL summary refetch). */
  refreshCallbacks?: Array<() => void | Promise<void>>;
}

export interface UseUptimeMonitorsReturn {
  // Data
  monitors: Ref<Monitor[]>;
  loading: Ref<boolean>;
  total: Ref<number>;
  page: Ref<number>;
  pageSize: Ref<number>;
  dataVersion: Ref<number>;

  // Grouping
  groupingMode: Ref<GroupingMode>;
  groupingModeOptions: ComputedRef<{ label: string; value: GroupingMode }[]>;
  environmentGroups: Ref<EnvironmentGroup[]>;
  groupedMonitors: ComputedRef<MonitorTreeNode[]>;

  // Status-page linkage
  statusPages: Ref<StatusPage[]>;
  monitorStatusPageMap: ComputedRef<Map<string, StatusPage[]>>;

  // Fetch / pagination handlers
  fetchMonitors: () => Promise<void>;
  fetchStatusPages: () => Promise<void>;
  handlePageChange: (newPage: number) => void;
  handlePageSizeChange: (newSize: number) => void;
  handleSearch: () => void;
  handleResetFilters: () => void;

  // Pagination config
  paginationConfig: ComputedRef<{
    page: number;
    pageSize: number;
    itemCount: number;
    showSizePicker: boolean;
    pageSizes: number[];
    onChange: (page: number) => void;
    onUpdatePageSize: (size: number) => void;
    prefix: (info: { itemCount: number | undefined }) => string;
  }>;

  // Refresh timer plumbing
  registerRefreshCallback: (fn: () => void | Promise<void>) => void;

  // Detail drawer state
  selectedMonitor: Ref<Monitor | null>;
  showDetailDrawer: Ref<boolean>;
  selectMonitor: (monitor: Monitor) => void;
  closeDetailPanel: () => void;

  // Form modal state
  showFormModal: Ref<boolean>;
  editingMonitor: Ref<Monitor | null>;
  openCreateModal: () => void;
  openEditModal: (monitor: Monitor) => void;
  handleFormSave: (data: CreateMonitorRequest | UpdateMonitorRequest) => Promise<void>;

  // Lifecycle actions
  handlePause: (monitor: Monitor) => Promise<void>;
  handleResume: (monitor: Monitor) => Promise<void>;
  handleDelete: (monitor: Monitor) => Promise<void>;
  handleViewLogs: () => void;
  handleExportCSV: () => void;
  handleExportJSON: () => void;
}

// ==================== URL HELPERS ====================

/** Extract root domain from URL (e.g., telemetryflow.id from api.telemetryflow.id) */
function extractRootDomain(url: string): string {
  try {
    const parsed = new URL(url);
    const parts = parsed.hostname.split(".");
    if (parts.length >= 2) {
      return parts.slice(-2).join(".");
    }
    return parsed.hostname;
  } catch {
    return url;
  }
}

/** Extract subdomain from URL (e.g., api.telemetryflow.id) */
function extractSubdomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname;
  } catch {
    const match = url.match(/^(?:https?:\/\/)?([^/]+)/i);
    return match ? match[1] : url;
  }
}

/** Extract path from URL (e.g., /health) */
function extractPath(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.pathname || "/";
  } catch {
    return "/";
  }
}

// ==================== GROUPING HELPERS ====================

/** Calculate aggregated status from monitors */
function getAggregatedStatus(items: Monitor[]): MonitorStatus {
  const hasDown = items.some((m) => m.status === "down");
  const hasDegraded = items.some((m) => m.status === "degraded");
  const allPaused = items.every((m) => m.status === "paused" || m.isPaused);

  if (hasDown) return "down";
  if (hasDegraded) return "degraded";
  if (allPaused) return "paused";
  return "up";
}

/** Get environment for a monitor based on its tags or groupId */
function getMonitorEnvironment(monitor: Monitor): string {
  for (const tag of monitor.tags) {
    const lowerTag = tag.toLowerCase();
    if (lowerTag.includes("prod")) return "prod";
    if (lowerTag.includes("stag")) return "staging";
    if (lowerTag.includes("dev")) return "dev";
    if (lowerTag.includes("internal")) return "internal";
  }
  const url = monitor.url.toLowerCase();
  if (url.includes("prod") || url.includes("api.")) return "prod";
  if (url.includes("stag") || url.includes("staging.")) return "staging";
  if (url.includes("dev") || url.includes("localhost")) return "dev";
  return "internal";
}

// ==================== COMPOSABLE ====================

export function useUptimeMonitors(options: UseUptimeMonitorsOptions): UseUptimeMonitorsReturn {
  const { searchQuery, filterStatus, filterType } = options;
  // Defensive copy so callers can register after construction
  const refreshCallbacks: Array<() => void | Promise<void>> = options.refreshCallbacks
    ? [...options.refreshCallbacks]
    : [];

  const message = useMessage();
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  // ==================== DATA ====================

  const monitors = ref<Monitor[]>([]);
  const loading = ref(false);
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(10);
  const dataVersion = ref(0); // Version counter for forcing re-renders

  // Grouping mode: 'none' | 'domain' | 'environment'
  const groupingMode = ref<GroupingMode>("domain");

  const groupingModeOptions = computed<{ label: string; value: GroupingMode }[]>(() => [
    { label: t("monitoring.uptime.grouping.none"), value: "none" },
    { label: t("monitoring.uptime.grouping.domain"), value: "domain" },
    { label: t("monitoring.uptime.grouping.environment"), value: "environment" },
  ]);

  const environmentGroups = ref<EnvironmentGroup[]>([
    { id: "prod", name: t("monitoring.uptime.environments.production"), color: "#ef4444", icon: "carbon:cloud", monitorIds: [] },
    { id: "staging", name: t("monitoring.uptime.environments.staging"), color: "#f59e0b", icon: "carbon:cloud-satellite", monitorIds: [] },
    { id: "dev", name: t("monitoring.uptime.environments.development"), color: "#22c55e", icon: "carbon:code", monitorIds: [] },
    { id: "internal", name: t("monitoring.uptime.environments.internal"), color: "#6366f1", icon: "carbon:enterprise", monitorIds: [] },
  ]);

  // ==================== STATUS PAGE ASSOCIATION ====================

  const statusPages = ref<StatusPage[]>([]);
  const monitorStatusPageMap = computed(() => {
    const map = new Map<string, StatusPage[]>();
    for (const sp of statusPages.value) {
      for (const m of sp.monitors) {
        if (!map.has(m.monitorId)) map.set(m.monitorId, []);
        map.get(m.monitorId)!.push(sp);
      }
    }
    return map;
  });

  async function fetchStatusPages() {
    try {
      const result = await statusPageApi.listStatusPages({ pageSize: 100 });
      statusPages.value = result.data;
    } catch {
      // Non-critical — status page column will just be empty
    }
  }

  // ==================== GROUPED DATA ====================

  /**
   * Group monitors into hierarchy:
   * - Domain mode: Domain -> Subdomain -> Endpoint
   * - Environment mode: Environment -> Endpoint
   */
  const groupedMonitors = computed<MonitorTreeNode[]>(() => {
    // No grouping - flat list
    if (groupingMode.value === "none") {
      return monitors.value.map((m) => ({
        id: m.id,
        name: m.name,
        url: m.url,
        type: m.type,
        status: m.status,
        level: "endpoint" as const,
        original: m,
      }));
    }

    // Environment grouping
    if (groupingMode.value === "environment") {
      const envMap = new Map<string, Monitor[]>();

      monitors.value.forEach((monitor) => {
        const envId = getMonitorEnvironment(monitor);
        if (!envMap.has(envId)) {
          envMap.set(envId, []);
        }
        envMap.get(envId)!.push(monitor);
      });

      const result: MonitorTreeNode[] = [];

      environmentGroups.value.forEach((group) => {
        const monitorsInGroup = envMap.get(group.id) || [];
        if (monitorsInGroup.length === 0) return;

        const avgUptime = monitorsInGroup.reduce((acc, m) => acc + (m.uptimeStats?.uptime24h || 0), 0) / monitorsInGroup.length;

        result.push({
          id: `env-${group.id}`,
          name: group.name,
          url: "",
          type: "https",
          status: getAggregatedStatus(monitorsInGroup),
          level: "environment",
          childCount: monitorsInGroup.length,
          avgUptime,
          color: group.color,
          icon: group.icon,
          children: monitorsInGroup.map((m) => ({
            id: m.id,
            name: m.name,
            url: m.url,
            type: m.type,
            status: m.status,
            level: "endpoint" as const,
            original: m,
          })),
        });
      });

      return result;
    }

    // Domain grouping (default)

    // Step 1: Group by root domain
    const domainMap = new Map<string, Map<string, Monitor[]>>();

    monitors.value.forEach((monitor) => {
      const rootDomain = extractRootDomain(monitor.url);
      const subdomain = extractSubdomain(monitor.url);

      if (!domainMap.has(rootDomain)) {
        domainMap.set(rootDomain, new Map());
      }

      const subdomainMap = domainMap.get(rootDomain)!;
      if (!subdomainMap.has(subdomain)) {
        subdomainMap.set(subdomain, []);
      }
      subdomainMap.get(subdomain)!.push(monitor);
    });

    // Step 2: Build tree structure
    const result: MonitorTreeNode[] = [];

    domainMap.forEach((subdomainMap, rootDomain) => {
      const allMonitorsInDomain: Monitor[] = [];
      subdomainMap.forEach((mons) => allMonitorsInDomain.push(...mons));

      // If only 1 subdomain with 1 monitor, no grouping needed
      if (subdomainMap.size === 1 && allMonitorsInDomain.length === 1) {
        const m = allMonitorsInDomain[0];
        result.push({
          id: m.id,
          name: m.name,
          url: m.url,
          type: m.type,
          status: m.status,
          level: "endpoint",
          original: m,
        });
        return;
      }

      // Create domain node
      const avgUptime = allMonitorsInDomain.reduce((acc, m) => acc + (m.uptimeStats?.uptime24h || 0), 0) / allMonitorsInDomain.length;

      const subdomainNodes: MonitorTreeNode[] = [];

      subdomainMap.forEach((subdomainMonitors, subdomain) => {
        // If only 1 monitor in subdomain, flatten it
        if (subdomainMonitors.length === 1) {
          const m = subdomainMonitors[0];
          subdomainNodes.push({
            id: m.id,
            name: `${m.name}`,
            url: m.url,
            type: m.type,
            status: m.status,
            level: "endpoint",
            original: m,
          });
        } else {
          // Create subdomain node with endpoint children
          const subAvgUptime = subdomainMonitors.reduce((acc, m) => acc + (m.uptimeStats?.uptime24h || 0), 0) / subdomainMonitors.length;

          subdomainNodes.push({
            id: `subdomain-${subdomain}`,
            name: subdomain,
            url: subdomain,
            type: "https",
            status: getAggregatedStatus(subdomainMonitors),
            level: "subdomain",
            childCount: subdomainMonitors.length,
            avgUptime: subAvgUptime,
            children: subdomainMonitors.map((m) => ({
              id: m.id,
              name: `${extractPath(m.url)} - ${m.name}`,
              url: m.url,
              type: m.type,
              status: m.status,
              level: "endpoint" as const,
              original: m,
            })),
          });
        }
      });

      // If only 1 subdomain (but multiple endpoints), skip domain level
      if (subdomainMap.size === 1 && subdomainNodes[0].children) {
        result.push(subdomainNodes[0]);
      } else {
        result.push({
          id: `domain-${rootDomain}`,
          name: rootDomain,
          url: rootDomain,
          type: "https",
          status: getAggregatedStatus(allMonitorsInDomain),
          level: "domain",
          childCount: subdomainMap.size,
          avgUptime,
          children: subdomainNodes,
        });
      }
    });

    // Sort by name
    return result.sort((a, b) => a.name.localeCompare(b.name));
  });

  // ==================== FETCH ====================

  async function fetchMonitors() {
    loading.value = true;
    try {
      // When grouping is enabled, fetch ALL monitors (no pagination)
      // When no grouping, use normal pagination
      const query: ListMonitorsQuery = {
        page: groupingMode.value === "none" ? page.value : 1,
        pageSize: groupingMode.value === "none" ? pageSize.value : 1000, // Fetch all when grouped
        status: filterStatus.value ?? undefined,
        type: filterType.value ?? undefined,
      };

      const result = await uptimeApi.listMonitors(query);

      // Force Vue reactivity by creating a new array reference
      monitors.value = [...result.data];
      total.value = result.total;
      dataVersion.value++; // Increment version to force re-render
    } catch (error) {
      message.error(t("monitoring.uptime.messages.fetchFailed"));
      console.error(error);
    } finally {
      loading.value = false;
    }
  }

  function handlePageChange(newPage: number) {
    page.value = newPage;
    fetchMonitors();
  }

  function handlePageSizeChange(newSize: number) {
    pageSize.value = newSize;
    page.value = 1;
    fetchMonitors();
  }

  function handleSearch() {
    page.value = 1;
    fetchMonitors();
  }

  function handleResetFilters() {
    searchQuery.value = "";
    filterStatus.value = null;
    filterType.value = null;
    page.value = 1;
    fetchMonitors();
  }

  // ==================== REFRESH TIMER ====================

  let refreshTimer: ReturnType<typeof setInterval> | null = null;

  function registerRefreshCallback(fn: () => void | Promise<void>) {
    refreshCallbacks.push(fn);
  }

  function startRefreshTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(() => {
        fetchMonitors();
        refreshCallbacks.forEach((fn) => fn());
      }, appStore.refreshInterval);
    }
  }

  onMounted(() => {
    fetchMonitors();
    fetchStatusPages();
    startRefreshTimer();
  });

  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });

  // Refetch when global time range changes
  watch(() => appStore.globalTimeRange, () => {
    fetchMonitors();
  }, { deep: true });

  // Restart the timer whenever the refresh interval changes
  watch(() => appStore.refreshInterval, () => startRefreshTimer());

  // Refetch when grouping mode changes (to get all data for grouped views)
  watch(groupingMode, () => {
    page.value = 1;
    fetchMonitors();
  });

  // ==================== PAGINATION CONFIG ====================

  const paginationConfig = computed(() => ({
    page: page.value,
    pageSize: pageSize.value,
    itemCount: groupingMode.value === 'none' ? total.value : groupedMonitors.value.length,
    showSizePicker: true,
    pageSizes: [10, 20, 50, 100, 200, 500, 1000, 10000],
    onChange: handlePageChange,
    onUpdatePageSize: handlePageSizeChange,
    prefix: ({ itemCount }: { itemCount: number | undefined }) => t("monitoring.uptime.totalCount", { n: itemCount ?? 0 }),
  }));

  // ==================== DETAIL DRAWER ====================

  const selectedMonitor = ref<Monitor | null>(null);
  const showDetailDrawer = ref(false);

  function selectMonitor(monitor: Monitor) {
    selectedMonitor.value = monitor;
    showDetailDrawer.value = true;
  }

  function closeDetailPanel() {
    showDetailDrawer.value = false;
    // Delay clearing the monitor to allow drawer close animation
    setTimeout(() => {
      selectedMonitor.value = null;
    }, 300);
  }

  // ==================== FORM MODAL ====================

  const showFormModal = ref(false);
  const editingMonitor = ref<Monitor | null>(null);

  function openCreateModal() {
    editingMonitor.value = null;
    showFormModal.value = true;
  }

  function openEditModal(monitor: Monitor) {
    editingMonitor.value = monitor;
    showFormModal.value = true;
  }

  async function handleFormSave(data: CreateMonitorRequest | UpdateMonitorRequest) {
    try {
      // Validate required fields
      if (!data.name || !data.name.trim()) {
        message.error(t("monitoring.uptime.messages.nameRequired"));
        return;
      }
      if (!data.url || !data.url.trim()) {
        message.error(t("monitoring.uptime.messages.urlRequired"));
        return;
      }

      if (editingMonitor.value) {
        // Edit mode
        await uptimeApi.updateMonitor(editingMonitor.value.id, data);
        message.success(t("monitoring.uptime.messages.updateSuccess"));

        // Update selected monitor if it's the one being edited
        if (selectedMonitor.value?.id === editingMonitor.value.id) {
          const refreshed = await uptimeApi.getMonitor(editingMonitor.value.id);
          selectedMonitor.value = refreshed;
        }
      } else {
        // Create mode
        await uptimeApi.createMonitor(data as CreateMonitorRequest);
        message.success(t("monitoring.uptime.messages.createSuccess"));
      }

      showFormModal.value = false;

      // Refresh the monitors list to get updated data
      await fetchMonitors();

      // Force Vue to update the DOM
      await nextTick();
    } catch (error: any) {
      const errorMsg = getApiErrorMessage(error, t("monitoring.uptime.messages.operationFailed"));
      message.error(editingMonitor.value ? t("monitoring.uptime.messages.updateFailed", { error: errorMsg }) : t("monitoring.uptime.messages.createFailed", { error: errorMsg }));
      console.error('[handleFormSave] Error:', error);
    }
  }

  // ==================== ACTIONS ====================

  async function handlePause(monitor: Monitor) {
    try {
      await uptimeApi.pauseMonitor(monitor.id);
      message.success(t("monitoring.uptime.messages.paused"));
      await fetchMonitors();
    } catch (error) {
      message.error(t("monitoring.uptime.messages.pauseFailed"));
      console.error(error);
    }
  }

  async function handleResume(monitor: Monitor) {
    try {
      await uptimeApi.resumeMonitor(monitor.id);
      message.success(t("monitoring.uptime.messages.resumed"));
      await fetchMonitors();
    } catch (error) {
      message.error(t("monitoring.uptime.messages.resumeFailed"));
      console.error(error);
    }
  }

  async function handleDelete(monitor: Monitor) {
    try {
      await uptimeApi.deleteMonitor(monitor.id);
      message.success(t("monitoring.uptime.messages.deleted"));
      await fetchMonitors();
    } catch (error) {
      message.error(t("monitoring.uptime.messages.deleteFailed"));
      console.error(error);
    }
  }

  function handleViewLogs() {
    if (selectedMonitor.value) {
      // Navigate to Logs Discover filtered to THIS monitor. Uptime checks are
      // dual-written to the logs table with resource attr uptime.monitor_id, so
      // `monitorId` maps (via tfql.ts) to the structured uptimeMonitorId filter —
      // an exact, indexed match. Target by route NAME: path "/logs" is a string
      // redirect that would strip the query.
      router.push({
        name: "Logs",
        query: { monitorId: selectedMonitor.value.id },
      });
    }
  }

  function handleExportCSV() {
    const filename = getExportFilename("uptime-monitors");
    exportToCSV(monitors.value as unknown as Record<string, unknown>[], filename);
  }

  function handleExportJSON() {
    const filename = getExportFilename("uptime-monitors");
    exportToJSON(monitors.value, filename);
  }

  return {
    // Data
    monitors,
    loading,
    total,
    page,
    pageSize,
    dataVersion,

    // Grouping
    groupingMode,
    groupingModeOptions,
    environmentGroups,
    groupedMonitors,

    // Status-page linkage
    statusPages,
    monitorStatusPageMap,

    // Fetch / pagination handlers
    fetchMonitors,
    fetchStatusPages,
    handlePageChange,
    handlePageSizeChange,
    handleSearch,
    handleResetFilters,

    // Pagination config
    paginationConfig,

    // Refresh timer plumbing
    registerRefreshCallback,

    // Detail drawer state
    selectedMonitor,
    showDetailDrawer,
    selectMonitor,
    closeDetailPanel,

    // Form modal state
    showFormModal,
    editingMonitor,
    openCreateModal,
    openEditModal,
    handleFormSave,

    // Lifecycle actions
    handlePause,
    handleResume,
    handleDelete,
    handleViewLogs,
    handleExportCSV,
    handleExportJSON,
  };
}

// useRcasData — owns ALL state, fetching and handlers for the
// Operations → RCA Reports page. Lists COMPLETED Root Cause Analysis (RCA) reports org-wide (newest
// first) with the incident joined for context (title/severity/status),
// stat cards, status filter + search, and detail selection.
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { alertingApi } from "@/api/alerting";
import type { StatPanelConfig } from "@/utils/stat-panel";
import type { Alert } from "@/types";

export interface RcaRow {
  id: string;
  incidentId: string;
  status: string;
  analysisType: string;
  model?: string;
  error?: string | null;
  generatedAt?: string;
  createdAt: string;
  /** Joined from listIncidents */
  incidentTitle?: string;
  incidentSeverity?: string;
  incidentStatus?: string;
}

export function useRcasData() {
  const { t } = useI18n();

  const loading = ref(false);
  const rows = ref<RcaRow[]>([]);
  const searchQuery = ref("");
  // Multi-select categorical filter (empty array = all).
  const statusFilter = ref<Array<"completed" | "failed">>([]);
  const selectedRca = ref<RcaRow | null>(null);
  const detailRca = ref<{ content: string | null } | null>(null);
  const detailLoading = ref(false);

  // Initial-load promise: deep-link handlers await this so the row (and its
  // incident title) exists before selecting.
  let readyPromise: Promise<void> | null = null;
  function ready(): Promise<void> {
    if (!readyPromise) readyPromise = refresh().then(() => undefined);
    return readyPromise;
  }

  async function refresh() {
    loading.value = true;
    try {
      const [rcas, incidents] = await Promise.all([
        alertingApi.listRcaAnalyses({ page: 1, pageSize: 100 }),
        alertingApi.listIncidents(),
      ]);
      const byId = new Map<string, Alert>(
        incidents.map((i) => [i.id, i] as const),
      );
      rows.value = rcas.items.map((r) => {
        const inc = byId.get(r.incidentId);
        return {
          ...r,
          incidentTitle: inc?.ruleName ?? r.incidentId,
          incidentSeverity: inc?.severity ?? "info",
          incidentStatus: inc?.status ?? "unknown",
        };
      });
    } catch (e) {
      console.error("[useRcasData] refresh:", e);
      rows.value = [];
    } finally {
      loading.value = false;
    }
  }

  onMounted(refresh);

  const filteredRows = computed(() => {
    let list = rows.value;
    if (statusFilter.value.length) {
      list = list.filter((r) => statusFilter.value.includes(r.status as "completed" | "failed"));
    }
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          (r.incidentTitle ?? "").toLowerCase().includes(q) ||
          r.analysisType.toLowerCase().includes(q) ||
          (r.model ?? "").toLowerCase().includes(q),
      );
    }
    return list;
  });

  const totalCount = computed(() => rows.value.length);
  const completedCount = computed(
    () => rows.value.filter((r) => r.status === "completed").length,
  );
  const failedCount = computed(
    () => rows.value.filter((r) => r.status === "failed").length,
  );
  const autoCount = computed(
    () => rows.value.filter((r) => r.analysisType === "auto").length,
  );

  const statCards = computed<StatPanelConfig[]>(() => [
    { title: t("operations.rcas.stats.total"), value: totalCount.value, icon: "carbon:list", accent: "primary", color: "primary", valueColor: "#6366f1", format: "number" },
    { title: t("operations.rcas.stats.completed"), value: completedCount.value, icon: "carbon:checkmark-outline", accent: "success", color: "success", valueColor: "#22c55e", format: "number" },
    { title: t("operations.rcas.stats.failed"), value: failedCount.value, icon: "carbon:warning-alt", accent: "error", color: "error", valueColor: "#ef4444", format: "number" },
    { title: t("operations.rcas.stats.auto"), value: autoCount.value, icon: "carbon:ai-status", accent: "info", color: "info", valueColor: "#3b82f6", format: "number" },
  ]);

  /** Open the detail panel for an RCA row (fetch full analysis content). */
  async function selectRca(row: RcaRow) {
    selectedRca.value = row;
    detailRca.value = null;
    detailLoading.value = true;
    try {
      const full = await alertingApi.getRca(row.incidentId);
      detailRca.value = { content: full?.content ?? null };
    } catch {
      detailRca.value = { content: null };
    } finally {
      detailLoading.value = false;
    }
  }

  function clearSelection() {
    selectedRca.value = null;
    detailRca.value = null;
  }

  function applyFilters() {
    // Filters are live computeds — Apply just refetches the org feed.
    void refresh();
  }

  return {
    loading,
    rows,
    filteredRows,
    searchQuery,
    statusFilter,
    statCards,
    selectedRca,
    detailRca,
    detailLoading,
    refresh,
    ready,
    selectRca,
    clearSelection,
    applyFilters,
  };
}

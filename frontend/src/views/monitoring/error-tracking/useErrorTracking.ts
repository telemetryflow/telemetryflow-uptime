/**
 * useErrorTracking — Issues List composable (Signals → APM → Error Tracking).
 *
 * Owns state, fetch, filters, derived stat rollups, and polling for index.vue.
 * Reads the global time range + refresh interval from the app store. Fails closed
 * to an empty list on error (never throws into the view).
 */
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import type { SelectOption } from "naive-ui";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import { useAppStore } from "@/store";
import {
  errorTrackingApi,
  type ErrorIssue,
  type IssueState,
  type IssueLevel,
} from "@/api/error-tracking";

const SEARCH_DEBOUNCE_MS = 300;

export function useErrorTracking() {
  const { t } = useI18n();
  const appStore = useAppStore();
  const route = useRoute();

  const loading = ref(false);
  const issues = ref<ErrorIssue[]>([]);

  const filterState = ref<IssueState | null>("unresolved");
  const filterLevel = ref<IssueLevel | null>(null);
  const filterEnvironment = ref<string | null>(null);
  // Optional release filter, driven by the ?release= query from the Releases page.
  const filterRelease = ref<string | null>(
    typeof route.query.release === "string" ? route.query.release : null,
  );
  const searchQuery = ref("");
  const debouncedSearch = ref("");

  let searchTimer: ReturnType<typeof setTimeout> | null = null;
  watch(searchQuery, (v) => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => (debouncedSearch.value = v), SEARCH_DEBOUNCE_MS);
  });

  // ── Fetch ──────────────────────────────────────────────────────────────────
  async function fetchIssues() {
    loading.value = true;
    try {
      const { start, end } = appStore.globalTimeRange;
      const result = await errorTrackingApi.listIssues({
        state: filterState.value,
        level: filterLevel.value,
        environment: filterEnvironment.value,
        release: filterRelease.value,
        from: new Date(start).toISOString(),
        to: new Date(end).toISOString(),
        sort: "last_seen",
      });
      issues.value = result.data;
    } catch (err: any) {
      console.error("[ErrorTracking] fetchIssues error:", err?.response?.data ?? err?.message ?? err);
      issues.value = [];
    } finally {
      loading.value = false;
    }
  }

  // Client-side search on top of the server-filtered set.
  const filteredIssues = computed(() => {
    const q = debouncedSearch.value.trim().toLowerCase();
    if (!q) return issues.value;
    return issues.value.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.shortId.toLowerCase().includes(q) ||
        (i.culprit ?? "").toLowerCase().includes(q) ||
        i.project.service.toLowerCase().includes(q),
    );
  });

  // ── Derived stat rollups (real, from the fetched set) ──────────────────────
  const stats = computed(() => {
    const list = issues.value;
    return {
      newIssues: list.filter((i) => i.substatus === "new").length,
      escalating: list.filter((i) => i.substatus === "escalating").length,
      regressed: list.filter((i) => i.state === "regressed" || i.substatus === "regressed").length,
      affectedUsers: list.reduce((s, i) => s + (i.users || 0), 0),
    };
  });

  // ── Filter options ─────────────────────────────────────────────────────────
  const stateOptions = computed<SelectOption[]>(() => [
    { label: t("monitoring.errorTracking.state.unresolved"), value: "unresolved" },
    { label: t("monitoring.errorTracking.state.resolved"), value: "resolved" },
    { label: t("monitoring.errorTracking.state.ignored"), value: "ignored" },
    { label: t("monitoring.errorTracking.state.regressed"), value: "regressed" },
    { label: t("monitoring.errorTracking.state.archived"), value: "archived" },
  ]);
  const levelOptions = computed<SelectOption[]>(() => [
    { label: t("monitoring.errorTracking.level.fatal"), value: "fatal" },
    { label: t("monitoring.errorTracking.level.error"), value: "error" },
    { label: t("monitoring.errorTracking.level.warning"), value: "warning" },
    { label: t("monitoring.errorTracking.level.info"), value: "info" },
    { label: t("monitoring.errorTracking.level.debug"), value: "debug" },
  ]);
  const environmentOptions = computed<SelectOption[]>(() => {
    const set = new Set(issues.value.map((i) => i.project.environment).filter(Boolean));
    return [...set].sort().map((e) => ({ label: e, value: e }));
  });

  function applyFilters() {
    void fetchIssues();
  }
  function resetFilters() {
    filterState.value = "unresolved";
    filterLevel.value = null;
    filterEnvironment.value = null;
    filterRelease.value = null;
    searchQuery.value = "";
    debouncedSearch.value = "";
    void fetchIssues();
  }

  // ── Polling + lifecycle ────────────────────────────────────────────────────
  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void fetchIssues(), appStore.refreshInterval);
    }
  }
  onMounted(() => {
    void fetchIssues();
    startTimer();
  });
  watch(() => appStore.refreshInterval, () => startTimer());
  watch(() => appStore.globalTimeRange, () => void fetchIssues(), { deep: true });
  watch(
    () => route.query.release,
    (v) => {
      filterRelease.value = typeof v === "string" ? v : null;
      void fetchIssues();
    },
  );
  onUnmounted(() => {
    if (timer) clearInterval(timer);
    if (searchTimer) clearTimeout(searchTimer);
  });

  return {
    loading,
    issues,
    filteredIssues,
    filterState,
    filterLevel,
    filterEnvironment,
    filterRelease,
    searchQuery,
    stats,
    stateOptions,
    levelOptions,
    environmentOptions,
    fetchIssues,
    applyFilters,
    resetFilters,
  };
}

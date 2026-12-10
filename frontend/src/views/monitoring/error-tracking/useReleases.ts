/**
 * useReleases — Releases page composable (Signals → APM → Error Tracking, Phase 2).
 *
 * Owns the release ledger + the Sentry integration surface: fetch, derived stat
 * rollups, enable/disable toggle, and polling on the global refresh interval.
 * Fails closed to an empty set on error (never throws into the view).
 */
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useAppStore } from "@/store";
import {
  errorTrackingApi,
  type ErrorRelease,
  type SentryIntegration,
} from "@/api/error-tracking";

export function useReleases() {
  const appStore = useAppStore();

  const loading = ref(false);
  const releases = ref<ErrorRelease[]>([]);

  const integration = ref<SentryIntegration | null>(null);
  const integrationLoading = ref(false);

  // ── TFO Filter (Service / Environment / Symbolication) ──────────────────────
  const filterService = ref<string | null>(null);
  const filterEnvironment = ref<string | null>(null);
  const filterSymbolication = ref<string | null>(null);

  const toOpts = (vals: string[]) =>
    [...new Set(vals.filter(Boolean))].sort().map((v) => ({ label: v, value: v }));
  const serviceOptions = computed(() => toOpts(releases.value.map((r) => r.project.service)));
  const environmentOptions = computed(() => toOpts(releases.value.map((r) => r.project.environment)));
  const symbolicationOptions = computed(() => toOpts(releases.value.map((r) => r.symbolication)));

  const filteredReleases = computed(() =>
    releases.value.filter(
      (r) =>
        (!filterService.value || r.project.service === filterService.value) &&
        (!filterEnvironment.value || r.project.environment === filterEnvironment.value) &&
        (!filterSymbolication.value || r.symbolication === filterSymbolication.value),
    ),
  );

  function resetReleaseFilters() {
    filterService.value = null;
    filterEnvironment.value = null;
    filterSymbolication.value = null;
  }

  async function fetchReleases() {
    loading.value = true;
    try {
      const result = await errorTrackingApi.listReleases({});
      releases.value = result.data;
    } catch (err: any) {
      console.error("[ErrorTracking] fetchReleases error:", err?.response?.data ?? err?.message ?? err);
      releases.value = [];
    } finally {
      loading.value = false;
    }
  }

  async function fetchIntegration() {
    integrationLoading.value = true;
    try {
      integration.value = await errorTrackingApi.getSentryIntegration();
    } catch (err: any) {
      console.error("[ErrorTracking] fetchIntegration error:", err?.response?.data ?? err?.message ?? err);
      integration.value = null;
    } finally {
      integrationLoading.value = false;
    }
  }

  async function toggleEnabled(next: boolean) {
    integrationLoading.value = true;
    try {
      integration.value = await errorTrackingApi.updateSentryIntegration({ enabled: next });
    } catch (err: any) {
      console.error("[ErrorTracking] toggleEnabled error:", err?.response?.data ?? err?.message ?? err);
    } finally {
      integrationLoading.value = false;
    }
  }

  // ── Derived stat rollups (real, from the fetched set) ───────────────────────
  const stats = computed(() => {
    const list = releases.value;
    return {
      releases: list.length,
      newIssues: list.reduce((s, r) => s + (r.newIssues || 0), 0),
      regressed: list.reduce((s, r) => s + (r.regressed || 0), 0),
      affectedUsers: list.reduce((s, r) => s + (r.users || 0), 0),
    };
  });

  async function refresh() {
    await Promise.all([fetchReleases(), fetchIntegration()]);
  }

  // ── Polling + lifecycle ─────────────────────────────────────────────────────
  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void fetchReleases(), appStore.refreshInterval);
    }
  }
  onMounted(() => {
    void refresh();
    startTimer();
  });
  watch(() => appStore.refreshInterval, () => startTimer());
  watch(() => appStore.globalTimeRange, () => void fetchReleases(), { deep: true });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });

  return {
    loading,
    releases,
    filteredReleases,
    filterService,
    filterEnvironment,
    filterSymbolication,
    serviceOptions,
    environmentOptions,
    symbolicationOptions,
    resetReleaseFilters,
    stats,
    integration,
    integrationLoading,
    fetchReleases,
    toggleEnabled,
    refresh,
  };
}

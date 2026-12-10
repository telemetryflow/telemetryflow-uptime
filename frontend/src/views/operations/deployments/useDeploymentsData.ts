/**
 * useDeploymentsData — Deployments list composable (Operations → Deployments).
 *
 * Owns state, fetch, filters, derived stat rollups and polling for index.vue.
 * Reads the global refresh interval from the app store. Fails closed to an empty
 * list on error (never throws into the view).
 */
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import type { SelectOption } from "naive-ui";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store";
import {
  deploymentTrackingApi,
  type Deployment,
  type DeploymentStatus,
  type DeploymentProvider,
} from "@/api/deployment-tracking";

const SEARCH_DEBOUNCE_MS = 300;

export function useDeploymentsData() {
  const { t } = useI18n();
  const appStore = useAppStore();

  const loading = ref(false);
  const deployments = ref<Deployment[]>([]);

  const filterService = ref<string | null>(null);
  const filterEnvironment = ref<string | null>(null);
  const filterStatus = ref<DeploymentStatus | null>(null);
  const filterProvider = ref<DeploymentProvider | null>(null);

  const searchQuery = ref("");
  const debouncedSearch = ref("");
  let searchTimer: ReturnType<typeof setTimeout> | null = null;
  watch(searchQuery, (v) => {
    if (searchTimer) clearTimeout(searchTimer);
    searchTimer = setTimeout(() => (debouncedSearch.value = v), SEARCH_DEBOUNCE_MS);
  });

  async function fetchDeployments() {
    loading.value = true;
    try {
      const result = await deploymentTrackingApi.listDeployments({
        service: filterService.value,
        environment: filterEnvironment.value,
        status: filterStatus.value,
        provider: filterProvider.value,
        limit: 100,
        offset: 0,
      });
      deployments.value = result.data;
    } catch {
      // Fail closed — never throw into the view.
      deployments.value = [];
    } finally {
      loading.value = false;
    }
  }

  const filteredDeployments = computed(() => {
    const q = debouncedSearch.value.trim().toLowerCase();
    if (!q) return deployments.value;
    return deployments.value.filter(
      (d) =>
        d.service.toLowerCase().includes(q) ||
        d.version.toLowerCase().includes(q) ||
        (d.commitRef ?? "").toLowerCase().includes(q) ||
        d.externalId.toLowerCase().includes(q),
    );
  });

  // ── Derived stat rollups (4 cards, real data) ──────────────────────────────
  const stats = computed(() => {
    const list = deployments.value;
    const total = list.length;
    const success = list.filter((d) => d.status === "success").length;
    const failed = list.filter(
      (d) => d.status === "failed" || d.status === "rolled_back",
    ).length;
    const running = list.filter(
      (d) => d.status === "running" || d.status === "queued",
    ).length;
    const successRate = total > 0 ? Math.round((success / total) * 100) : 0;
    return { total, successRate, failed, running };
  });

  // ── Filter options ───────────────────────────────────────────────────────
  const serviceOptions = computed<SelectOption[]>(() => {
    const set = new Set(deployments.value.map((d) => d.service).filter(Boolean));
    return [...set].sort().map((s) => ({ label: s, value: s }));
  });
  const environmentOptions = computed<SelectOption[]>(() => {
    const set = new Set(
      deployments.value.map((d) => d.environment).filter(Boolean),
    );
    return [...set].sort().map((e) => ({ label: e, value: e }));
  });
  const statusOptions = computed<SelectOption[]>(() => [
    { label: t("operations.deployments.status.queued"), value: "queued" },
    { label: t("operations.deployments.status.running"), value: "running" },
    { label: t("operations.deployments.status.success"), value: "success" },
    { label: t("operations.deployments.status.failed"), value: "failed" },
    { label: t("operations.deployments.status.rolled_back"), value: "rolled_back" },
  ]);
  const providerOptions = computed<SelectOption[]>(() => {
    const set = new Set(deployments.value.map((d) => d.provider).filter(Boolean));
    return [...set].sort().map((p) => ({ label: p, value: p }));
  });

  function applyFilters() {
    void fetchDeployments();
  }
  function resetFilters() {
    filterService.value = null;
    filterEnvironment.value = null;
    filterStatus.value = null;
    filterProvider.value = null;
    searchQuery.value = "";
    debouncedSearch.value = "";
    void fetchDeployments();
  }

  // ── Polling + lifecycle ────────────────────────────────────────────────────
  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void fetchDeployments(), appStore.refreshInterval);
    }
  }
  onMounted(() => {
    void fetchDeployments();
    startTimer();
  });
  watch(() => appStore.refreshInterval, () => startTimer());
  onUnmounted(() => {
    if (timer) clearInterval(timer);
    if (searchTimer) clearTimeout(searchTimer);
  });

  return {
    loading,
    deployments,
    filteredDeployments,
    filterService,
    filterEnvironment,
    filterStatus,
    filterProvider,
    searchQuery,
    stats,
    serviceOptions,
    environmentOptions,
    statusOptions,
    providerOptions,
    fetchDeployments,
    applyFilters,
    resetFilters,
  };
}

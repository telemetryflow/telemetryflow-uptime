import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { dbMonitoringCockroachdbApi } from '@/api/db-monitoring-cockroachdb';
import type {
  CockroachdbInstance,
  CockroachdbOverviewStats,
  CockroachdbMetricSeries,
  CockroachdbQueryFingerprint,
  CockroachdbContentionEvent,
  CockroachdbRangeHeatmap,
} from '@/types/db-monitoring-cockroachdb';

export const useDbCockroachdbStore = defineStore('db-cockroachdb', () => {
  // State
  const instances = ref<CockroachdbInstance[]>([]);
  const selectedInstance = ref<CockroachdbInstance | null>(null);
  const overviewStats = ref<CockroachdbOverviewStats>({
    totalInstances: 0,
    healthyInstances: 0,
    warningInstances: 0,
    criticalInstances: 0,
  });
  const metrics = ref<CockroachdbMetricSeries[]>([]);
  const queries = ref<CockroachdbQueryFingerprint[]>([]);
  const selectedQuery = ref<CockroachdbQueryFingerprint | null>(null);
  const contentionEvents = ref<CockroachdbContentionEvent[]>([]);
  const rangeHeatmap = ref<CockroachdbRangeHeatmap>({});
  const loading = ref(false);
  const error = ref<string | null>(null);
  const totalInstances = ref(0);

  // Getters
  const healthyCount = computed(() =>
    instances.value.filter((i) => i.status === 'healthy').length,
  );
  const degradedCount = computed(() =>
    instances.value.filter((i) => i.status === 'degraded').length,
  );
  const unreachableCount = computed(() =>
    instances.value.filter((i) => i.status === 'unreachable').length,
  );
  const liveNodeCount = computed(() => {
    if (!selectedInstance.value?.nodes) return 0;
    return Object.values(selectedInstance.value.nodes).filter((n) => n.isLive).length;
  });
  const totalRanges = computed(() =>
    (selectedInstance.value?.metadata as any)?.totalRanges ?? 0,
  );

  // Actions
  async function fetchInstances(params?: Record<string, unknown>) {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringCockroachdbApi.listInstances(params);
      instances.value = result.instances;
      totalInstances.value = result.total;
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchInstance(id: string) {
    loading.value = true;
    error.value = null;
    try {
      selectedInstance.value = await dbMonitoringCockroachdbApi.getInstance(id);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchOverviewStats() {
    try {
      overviewStats.value = await dbMonitoringCockroachdbApi.getOverviewStats();
    } catch {
      // silent fail for overview
    }
  }

  async function fetchMetrics(
    instanceId: string,
    params?: { metric_names?: string; from?: string; to?: string; step?: string },
  ) {
    loading.value = true;
    try {
      metrics.value = await dbMonitoringCockroachdbApi.getMetrics(instanceId, params);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchQueries(
    instanceId: string,
    params?: { from?: string; to?: string; sort?: string; limit?: number },
  ) {
    loading.value = true;
    try {
      queries.value = await dbMonitoringCockroachdbApi.getQueries(instanceId, params);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchQueryFingerprint(instanceId: string, fingerprintId: string) {
    loading.value = true;
    try {
      selectedQuery.value = await dbMonitoringCockroachdbApi.getQueryFingerprint(instanceId, fingerprintId);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchContention(instanceId: string, from?: string, to?: string) {
    loading.value = true;
    try {
      contentionEvents.value = await dbMonitoringCockroachdbApi.getContention(instanceId, { from, to });
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchRangeHeatmap(instanceId: string) {
    loading.value = true;
    try {
      rangeHeatmap.value = await dbMonitoringCockroachdbApi.getRangeHeatmap(instanceId);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  function selectInstance(instance: CockroachdbInstance | null) {
    selectedInstance.value = instance;
  }

  return {
    instances,
    selectedInstance,
    overviewStats,
    metrics,
    queries,
    selectedQuery,
    contentionEvents,
    rangeHeatmap,
    loading,
    error,
    totalInstances,
    healthyCount,
    degradedCount,
    unreachableCount,
    liveNodeCount,
    totalRanges,
    fetchInstances,
    fetchInstance,
    fetchOverviewStats,
    fetchMetrics,
    fetchQueries,
    fetchQueryFingerprint,
    fetchContention,
    fetchRangeHeatmap,
    selectInstance,
  };
});

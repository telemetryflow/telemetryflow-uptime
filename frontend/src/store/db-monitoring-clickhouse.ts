import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { dbMonitoringClickhouseApi } from '@/api/db-monitoring-clickhouse';
import type {
  ClickHouseInstance,
  ClickHouseInstanceListResult,
  ClickHouseInstanceQueryParams,
  TimeSeriesResponse,
  QueryFingerprintResponse,
  FingerprintDetail,
  TableHealthResponse,
  ReplicationStatusResponse,
  ClusterTopologyResponse,
  StorageResponse,
  DictionaryResponse,
  MetricsQueryParams,
  QueriesQueryParams,
} from '@/types/db-monitoring-clickhouse';
import { useAppStore } from '@/store/app';

export const useDbClickhouseStore = defineStore('db-clickhouse', () => {
  const instances = ref<ClickHouseInstance[]>([]);
  const selectedInstance = ref<ClickHouseInstance | null>(null);
  const metrics = ref<TimeSeriesResponse | null>(null);
  const queries = ref<QueryFingerprintResponse | null>(null);
  const queryFingerprint = ref<FingerprintDetail | null>(null);
  const tables = ref<TableHealthResponse | null>(null);
  const replication = ref<ReplicationStatusResponse | null>(null);
  const cluster = ref<ClusterTopologyResponse | null>(null);
  const storage = ref<StorageResponse | null>(null);
  const dictionaries = ref<DictionaryResponse | null>(null);

  const total = ref(0);
  const currentPage = ref(1);
  const totalPages = ref(1);

  const loadingInstances = ref(false);
  const loadingMetrics = ref(false);
  const loadingQueries = ref(false);
  const loadingTables = ref(false);
  const loadingReplication = ref(false);
  const loadingCluster = ref(false);
  const loadingStorage = ref(false);
  const loadingDictionaries = ref(false);
  const submitting = ref(false);
  const error = ref<string | null>(null);

  const refreshInterval = ref<number>(30000);
  const refreshTimer = ref<ReturnType<typeof setInterval> | null>(null);

  const appStore = useAppStore();
  const timeRange = computed(() => {
    const interval = appStore.globalInterval;
    const map: Record<string, string> = { '5m': '1h', '10m': '1h', '15m': '1h', '30m': '1h', '45m': '1h', '1h': '1h', '3h': '6h', '6h': '6h', '12h': '24h', '24h': '24h', '2d': '7d', '7d': '7d', '14d': '30d', '30d': '30d', '90d': '30d' };
    return map[interval] ?? '1h';
  });
  const step = computed(() => {
    const interval = appStore.globalInterval;
    if (['5m', '10m', '15m', '30m', '45m', '1h', '3h', '6h'].includes(interval)) return '1m' as const;
    if (['12h', '24h', '2d', '7d'].includes(interval)) return '1h' as const;
    return '1d' as const;
  });

  const healthyCount = computed(() => instances.value.filter((i) => i.status === 'healthy').length);
  const degradedCount = computed(() => instances.value.filter((i) => i.status === 'degraded').length);
  const unreachableCount = computed(() => instances.value.filter((i) => i.status === 'unreachable').length);

  function getTimeRangeDates() {
    const { start, end } = appStore.globalTimeRange;
    return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
  }

  async function fetchInstances(params?: ClickHouseInstanceQueryParams): Promise<ClickHouseInstanceListResult> {
    loadingInstances.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringClickhouseApi.getInstances(params);
      const list = result.instances ?? (result as any).data ?? [];
      instances.value = list;
      total.value = result.total;
      currentPage.value = result.page;
      totalPages.value = result.totalPages;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch instances';
      return null as any;
    } finally {
      loadingInstances.value = false;
    }
  }

  async function fetchInstanceById(id: string): Promise<ClickHouseInstance> {
    loadingInstances.value = true;
    error.value = null;
    try {
      const inst = await dbMonitoringClickhouseApi.getInstanceById(id);
      selectedInstance.value = inst;
      return inst;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch instance';
      return null as any;
    } finally {
      loadingInstances.value = false;
    }
  }

  async function createInstance(payload: { name: string; host: string; httpPort?: number; nativePort?: number; clusterName?: string }): Promise<{ id: string }> {
    submitting.value = true;
    error.value = null;
    try {
      return await dbMonitoringClickhouseApi.createInstance(payload);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to create instance';
      throw e;
    } finally {
      submitting.value = false;
    }
  }

  async function updateInstance(id: string, payload: Partial<ClickHouseInstance>): Promise<void> {
    submitting.value = true;
    error.value = null;
    try {
      await dbMonitoringClickhouseApi.updateInstance(id, payload);
      if (selectedInstance.value?.id === id) await fetchInstanceById(id);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to update instance';
      return null as any;
    } finally {
      submitting.value = false;
    }
  }

  async function deleteInstance(id: string): Promise<void> {
    await dbMonitoringClickhouseApi.deleteInstance(id);
    instances.value = instances.value.filter((i) => i.id !== id);
    if (selectedInstance.value?.id === id) selectedInstance.value = null;
  }

  async function fetchMetrics(instanceId: string, params?: MetricsQueryParams): Promise<TimeSeriesResponse> {
    loadingMetrics.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringClickhouseApi.getMetrics(instanceId, params);
      metrics.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch metrics';
      return null as any;
    } finally {
      loadingMetrics.value = false;
    }
  }

  async function fetchQueries(instanceId: string, params?: QueriesQueryParams): Promise<QueryFingerprintResponse> {
    loadingQueries.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringClickhouseApi.getQueries(instanceId, params);
      queries.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch queries';
      return null as any;
    } finally {
      loadingQueries.value = false;
    }
  }

  async function fetchQueryFingerprint(instanceId: string, fingerprint: string): Promise<FingerprintDetail> {
    loadingQueries.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringClickhouseApi.getQueryFingerprint(instanceId, fingerprint);
      queryFingerprint.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch query fingerprint';
      return null as any;
    } finally {
      loadingQueries.value = false;
    }
  }

  async function fetchTables(instanceId: string): Promise<TableHealthResponse> {
    loadingTables.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringClickhouseApi.getTables(instanceId);
      tables.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch tables';
      return null as any;
    } finally {
      loadingTables.value = false;
    }
  }

  async function fetchTableParts(instanceId: string, db: string, table: string): Promise<TableHealthResponse> {
    loadingTables.value = true;
    error.value = null;
    try {
      return await dbMonitoringClickhouseApi.getTableParts(instanceId, db, table);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch table parts';
      return null as any;
    } finally {
      loadingTables.value = false;
    }
  }

  async function fetchReplication(instanceId: string): Promise<ReplicationStatusResponse> {
    loadingReplication.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringClickhouseApi.getReplication(instanceId);
      replication.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch replication status';
      return null as any;
    } finally {
      loadingReplication.value = false;
    }
  }

  async function fetchCluster(instanceId: string): Promise<ClusterTopologyResponse> {
    loadingCluster.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringClickhouseApi.getCluster(instanceId);
      cluster.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch cluster topology';
      return null as any;
    } finally {
      loadingCluster.value = false;
    }
  }

  async function fetchStorage(instanceId: string): Promise<StorageResponse> {
    loadingStorage.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringClickhouseApi.getStorage(instanceId);
      storage.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch storage info';
      return null as any;
    } finally {
      loadingStorage.value = false;
    }
  }

  async function fetchDictionaries(instanceId: string): Promise<DictionaryResponse> {
    loadingDictionaries.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringClickhouseApi.getDictionaries(instanceId);
      dictionaries.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch dictionaries';
      return null as any;
    } finally {
      loadingDictionaries.value = false;
    }
  }

  function setRefreshInterval(ms: number) {
    refreshInterval.value = ms;
    if (refreshTimer.value) {
      clearInterval(refreshTimer.value);
      refreshTimer.value = null;
    }
    if (ms > 0) {
      refreshTimer.value = setInterval(() => {
        if (selectedInstance.value) {
          const { from, to } = getTimeRangeDates();
          fetchMetrics(selectedInstance.value!.id, { from, to, step: step.value });
        }
      }, ms);
    }
  }

  return {
    instances, selectedInstance, metrics, queries, queryFingerprint,
    tables, replication, cluster, storage, dictionaries,
    total, currentPage, totalPages,
    loadingInstances, loadingMetrics, loadingQueries, loadingTables,
    loadingReplication, loadingCluster, loadingStorage, loadingDictionaries, submitting,
    error,
    refreshInterval, timeRange, step,
    healthyCount, degradedCount, unreachableCount,
    fetchInstances, fetchInstanceById, createInstance, updateInstance, deleteInstance,
    fetchMetrics, fetchQueries, fetchQueryFingerprint, fetchTables, fetchTableParts,
    fetchReplication, fetchCluster, fetchStorage, fetchDictionaries,
    setRefreshInterval, getTimeRangeDates,
  };
});

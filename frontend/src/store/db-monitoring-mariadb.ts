import { defineStore } from 'pinia';
import { ref } from 'vue';
import { dbMonitoringMariadbApi, mariaDBMonitoringApi } from '@/api/db-monitoring-mariadb';
import type {
  MariadbInstance,
  MariadbOverviewStats,
  QueryCacheMetrics,
  AriaMetrics,
  ColumnStoreMetrics,
  SpiderMetrics,
  ThreadPoolMetrics,
  ReplicationChannels,
  UserStats,
} from '@/types/db-monitoring-mariadb';

export const useDbMariadbStore = defineStore('db-mariadb', () => {
  const instances = ref<MariadbInstance[]>([]);
  const selectedInstance = ref<MariadbInstance | null>(null);
  const overviewStats = ref<MariadbOverviewStats | null>(null);
  const queryCacheMetrics = ref<QueryCacheMetrics | null>(null);
  const ariaMetrics = ref<AriaMetrics | null>(null);
  const columnStoreMetrics = ref<ColumnStoreMetrics | null>(null);
  const spiderMetrics = ref<SpiderMetrics | null>(null);
  const threadPoolMetrics = ref<ThreadPoolMetrics | null>(null);
  const replicationChannels = ref<ReplicationChannels | null>(null);
  const userStats = ref<UserStats | null>(null);
  const loading = ref(false);
  const metricsLoading = ref(false);
  const error = ref<string | null>(null);

  async function fetchInstances() {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringMariadbApi.listInstances();
      instances.value = result.instances;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch instances';
    } finally {
      loading.value = false;
    }
  }

  async function fetchOverviewStats() {
    error.value = null;
    try {
      overviewStats.value = await dbMonitoringMariadbApi.getOverviewStats();
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch overview stats';
    }
  }

  function selectInstance(instance: MariadbInstance | null) {
    selectedInstance.value = instance;
  }

  async function fetchQueryCacheMetrics(instanceId: string, params?: { from?: string; to?: string }) {
    metricsLoading.value = true;
    error.value = null;
    try {
      queryCacheMetrics.value = await mariaDBMonitoringApi.getQueryCacheMetrics(instanceId, params);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch query cache metrics';
    } finally {
      metricsLoading.value = false;
    }
  }

  async function fetchAriaMetrics(instanceId: string, params?: { from?: string; to?: string }) {
    metricsLoading.value = true;
    error.value = null;
    try {
      ariaMetrics.value = await mariaDBMonitoringApi.getAriaMetrics(instanceId, params);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch Aria metrics';
    } finally {
      metricsLoading.value = false;
    }
  }

  async function fetchColumnStoreMetrics(instanceId: string, params?: { from?: string; to?: string }) {
    metricsLoading.value = true;
    error.value = null;
    try {
      columnStoreMetrics.value = await mariaDBMonitoringApi.getColumnStoreMetrics(instanceId, params);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch ColumnStore metrics';
    } finally {
      metricsLoading.value = false;
    }
  }

  async function fetchSpiderMetrics(instanceId: string, params?: { from?: string; to?: string }) {
    metricsLoading.value = true;
    error.value = null;
    try {
      spiderMetrics.value = await mariaDBMonitoringApi.getSpiderMetrics(instanceId, params);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch Spider metrics';
    } finally {
      metricsLoading.value = false;
    }
  }

  async function fetchThreadPoolMetrics(instanceId: string, params?: { from?: string; to?: string }) {
    metricsLoading.value = true;
    error.value = null;
    try {
      threadPoolMetrics.value = await mariaDBMonitoringApi.getThreadPoolMetrics(instanceId, params);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch thread pool metrics';
    } finally {
      metricsLoading.value = false;
    }
  }

  async function fetchReplicationChannels(instanceId: string, params?: { from?: string; to?: string }) {
    metricsLoading.value = true;
    error.value = null;
    try {
      replicationChannels.value = await mariaDBMonitoringApi.getReplicationChannels(instanceId, params);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch replication channels';
    } finally {
      metricsLoading.value = false;
    }
  }

  async function fetchUserStats(
    instanceId: string,
    params?: { from?: string; to?: string; sortBy?: string; order?: 'ASC' | 'DESC'; page?: number; pageSize?: number },
  ) {
    metricsLoading.value = true;
    error.value = null;
    try {
      userStats.value = await mariaDBMonitoringApi.getUserStats(instanceId, params);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch user stats';
    } finally {
      metricsLoading.value = false;
    }
  }

  return {
    instances,
    selectedInstance,
    overviewStats,
    queryCacheMetrics,
    ariaMetrics,
    columnStoreMetrics,
    spiderMetrics,
    threadPoolMetrics,
    replicationChannels,
    userStats,
    loading,
    metricsLoading,
    error,
    fetchInstances,
    fetchOverviewStats,
    selectInstance,
    fetchQueryCacheMetrics,
    fetchAriaMetrics,
    fetchColumnStoreMetrics,
    fetchSpiderMetrics,
    fetchThreadPoolMetrics,
    fetchReplicationChannels,
    fetchUserStats,
  };
});

import { defineStore } from 'pinia';
import { ref } from 'vue';
import { dbMonitoringMongodbCommunityApi } from '@/api/db-monitoring-mongodb-community';
import type {
  MongoInstance,
  MongoReplicaSet,
  ReplicaSetWithMembers,
  TimeSeriesResponse,
  SlowQuery,
  QueryFingerprint,
  MongoCollectionStats,
  MongoIndexStats,
  WiredTigerMetrics,
  MongoSummary,
  InstanceStatus,
  OplogMetrics,
  ShardingOverview,
} from '@/types/db-monitoring-mongodb-community';

export const useDbMongodbCommunityStore = defineStore('db-mongodb-community', () => {
  // State
  const instances = ref<MongoInstance[]>([]);
  const selectedInstance = ref<MongoInstance | null>(null);
  const summary = ref<MongoSummary | null>(null);
  const replicaSets = ref<MongoReplicaSet[]>([]);
  const selectedReplicaSet = ref<ReplicaSetWithMembers | null>(null);
  const slowQueries = ref<SlowQuery[]>([]);
  const fingerprints = ref<QueryFingerprint[]>([]);
  const collections = ref<MongoCollectionStats[]>([]);
  const indexes = ref<MongoIndexStats[]>([]);
  const metrics = ref<TimeSeriesResponse | null>(null);
  const instanceStatus = ref<InstanceStatus | null>(null);
  const wiredTigerMetrics = ref<WiredTigerMetrics | null>(null);
  const oplogMetrics = ref<OplogMetrics | null>(null);
  const shardingOverview = ref<ShardingOverview | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const totalInstances = ref(0);

  // Actions
  async function fetchSummary() {
    loading.value = true;
    error.value = null;
    try {
      summary.value = await dbMonitoringMongodbCommunityApi.getSummary();
      instances.value = summary.value.instances;
      totalInstances.value = summary.value.totalInstances;
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchInstances(params?: { status?: string; replicaSet?: string; page?: number; limit?: number }) {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringMongodbCommunityApi.listInstances(params);
      instances.value = result.data;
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
      selectedInstance.value = await dbMonitoringMongodbCommunityApi.getInstance(id);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchInstanceStatus(id: string) {
    loading.value = true;
    error.value = null;
    try {
      instanceStatus.value = await dbMonitoringMongodbCommunityApi.getInstanceStatus(id);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchMetrics(id: string, params: { metricNames?: string; from?: string; to?: string; step?: string }) {
    loading.value = true;
    error.value = null;
    try {
      metrics.value = await dbMonitoringMongodbCommunityApi.getMetrics(id, params);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchReplicaSets() {
    loading.value = true;
    error.value = null;
    try {
      replicaSets.value = await dbMonitoringMongodbCommunityApi.listReplicaSets();
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchReplicaSetDetail(id: string) {
    loading.value = true;
    error.value = null;
    try {
      selectedReplicaSet.value = await dbMonitoringMongodbCommunityApi.getReplicaSet(id);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchOplog(id: string) {
    loading.value = true;
    error.value = null;
    try {
      oplogMetrics.value = await dbMonitoringMongodbCommunityApi.getOplog(id);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchShardingOverview() {
    loading.value = true;
    error.value = null;
    try {
      shardingOverview.value = await dbMonitoringMongodbCommunityApi.getShardingOverview();
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchSlowQueries(id: string, params?: { from?: string; to?: string; threshold?: number; limit?: number }) {
    loading.value = true;
    error.value = null;
    try {
      slowQueries.value = await dbMonitoringMongodbCommunityApi.getSlowQueries(id, params);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchFingerprints(id: string, params?: { from?: string; to?: string; limit?: number }) {
    loading.value = true;
    error.value = null;
    try {
      fingerprints.value = await dbMonitoringMongodbCommunityApi.getFingerprints(id, params);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchCollections(id: string, database?: string) {
    loading.value = true;
    error.value = null;
    try {
      collections.value = await dbMonitoringMongodbCommunityApi.getCollections(id, database);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchIndexes(id: string, database: string, collection: string) {
    loading.value = true;
    error.value = null;
    try {
      indexes.value = await dbMonitoringMongodbCommunityApi.getIndexes(id, database, collection);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchWiredTiger(id: string) {
    loading.value = true;
    error.value = null;
    try {
      wiredTigerMetrics.value = await dbMonitoringMongodbCommunityApi.getWiredTiger(id);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  function selectInstance(instance: MongoInstance | null) {
    selectedInstance.value = instance;
  }

  function clearError() {
    error.value = null;
  }

  return {
    // State
    instances,
    selectedInstance,
    summary,
    replicaSets,
    selectedReplicaSet,
    slowQueries,
    fingerprints,
    collections,
    indexes,
    metrics,
    instanceStatus,
    wiredTigerMetrics,
    oplogMetrics,
    shardingOverview,
    loading,
    error,
    totalInstances,
    // Actions
    fetchSummary,
    fetchInstances,
    fetchInstance,
    fetchInstanceStatus,
    fetchMetrics,
    fetchReplicaSets,
    fetchReplicaSetDetail,
    fetchOplog,
    fetchShardingOverview,
    fetchSlowQueries,
    fetchFingerprints,
    fetchCollections,
    fetchIndexes,
    fetchWiredTiger,
    selectInstance,
    clearError,
  };
});

import { defineStore } from 'pinia';
import { ref } from 'vue';
import { dbMonitoringMongodbAtlasApi } from '@/api/db-monitoring-mongodb-atlas';
import type {
  AtlasConnection,
  AtlasCluster,
  AtlasMetricsResponse,
  AtlasSlowQuery,
  AtlasAlert,
  AtlasBackupSnapshot,
  AtlasOverviewStats,
  CreateAtlasConnectionRequest,
  UpdateAtlasConnectionRequest,
  AtlasMetricsRequest,
  AtlasSlowQueryParams,
} from '@/types/db-monitoring-mongodb-atlas';

export const useDbMongodbAtlasStore = defineStore('db-mongodb-atlas', () => {
  // State
  const connections = ref<AtlasConnection[]>([]);
  const selectedConnection = ref<AtlasConnection | null>(null);
  const clusters = ref<AtlasCluster[]>([]);
  const selectedCluster = ref<AtlasCluster | null>(null);
  const metrics = ref<AtlasMetricsResponse | null>(null);
  const slowQueries = ref<AtlasSlowQuery[]>([]);
  const alerts = ref<AtlasAlert[]>([]);
  const snapshots = ref<AtlasBackupSnapshot[]>([]);
  const overviewStats = ref<AtlasOverviewStats | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const totalConnections = ref(0);
  const totalClusters = ref(0);
  const testResult = ref<{ success: boolean; message: string } | null>(null);
  const syncResult = ref<{ synced: number } | null>(null);

  // Actions - Overview
  async function fetchOverview() {
    loading.value = true;
    error.value = null;
    try {
      overviewStats.value = await dbMonitoringMongodbAtlasApi.getOverview();
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  // Actions - Connections
  async function fetchConnections() {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringMongodbAtlasApi.listConnections();
      connections.value = result.connections;
      totalConnections.value = result.total;
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchConnection(id: string) {
    loading.value = true;
    error.value = null;
    try {
      selectedConnection.value = await dbMonitoringMongodbAtlasApi.getConnection(id);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function createConnection(data: CreateAtlasConnectionRequest) {
    loading.value = true;
    error.value = null;
    try {
      const conn = await dbMonitoringMongodbAtlasApi.createConnection(data);
      connections.value = [...connections.value, conn];
      totalConnections.value += 1;
      return conn;
    } catch (e: any) {
      error.value = e.message;
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function updateConnection(id: string, data: UpdateAtlasConnectionRequest) {
    loading.value = true;
    error.value = null;
    try {
      const updated = await dbMonitoringMongodbAtlasApi.updateConnection(id, data);
      connections.value = connections.value.map((c) => (c.id === id ? updated : c));
      if (selectedConnection.value?.id === id) {
        selectedConnection.value = updated;
      }
      return updated;
    } catch (e: any) {
      error.value = e.message;
      return null;
    } finally {
      loading.value = false;
    }
  }

  async function deleteConnection(id: string) {
    loading.value = true;
    error.value = null;
    try {
      await dbMonitoringMongodbAtlasApi.deleteConnection(id);
      connections.value = connections.value.filter((c) => c.id !== id);
      totalConnections.value -= 1;
      if (selectedConnection.value?.id === id) {
        selectedConnection.value = null;
      }
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function testConnection(id: string) {
    loading.value = true;
    error.value = null;
    testResult.value = null;
    try {
      testResult.value = await dbMonitoringMongodbAtlasApi.testConnection(id);
    } catch (e: any) {
      error.value = e.message;
      testResult.value = { success: false, message: e.message };
    } finally {
      loading.value = false;
    }
  }

  async function syncClusters(id: string) {
    loading.value = true;
    error.value = null;
    syncResult.value = null;
    try {
      syncResult.value = await dbMonitoringMongodbAtlasApi.syncClusters(id);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  // Actions - Clusters
  async function fetchClusters(connectionId: string) {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringMongodbAtlasApi.getClusters(connectionId);
      clusters.value = result.clusters;
      totalClusters.value = result.total;
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  // Actions - Metrics
  async function fetchMetrics(connectionId: string, clusterName: string, params?: AtlasMetricsRequest) {
    loading.value = true;
    error.value = null;
    try {
      metrics.value = await dbMonitoringMongodbAtlasApi.getMetrics(connectionId, clusterName, params);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  // Actions - Slow Queries
  async function fetchSlowQueries(connectionId: string, clusterName: string, params?: AtlasSlowQueryParams) {
    loading.value = true;
    error.value = null;
    try {
      slowQueries.value = await dbMonitoringMongodbAtlasApi.getSlowQueries(connectionId, clusterName, params);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  // Actions - Alerts
  async function fetchAlerts(connectionId: string, params?: { status?: string; severity?: string }) {
    loading.value = true;
    error.value = null;
    try {
      alerts.value = await dbMonitoringMongodbAtlasApi.getAlerts(connectionId, params);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  // Actions - Snapshots
  async function fetchSnapshots(connectionId: string, clusterName: string) {
    loading.value = true;
    error.value = null;
    try {
      snapshots.value = await dbMonitoringMongodbAtlasApi.getSnapshots(connectionId, clusterName);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  // Helper functions
  function selectConnection(connection: AtlasConnection | null) {
    selectedConnection.value = connection;
  }

  function selectCluster(cluster: AtlasCluster | null) {
    selectedCluster.value = cluster;
  }

  function clearError() {
    error.value = null;
  }

  function clearTestResult() {
    testResult.value = null;
  }

  function clearSyncResult() {
    syncResult.value = null;
  }

  return {
    // State
    connections,
    selectedConnection,
    clusters,
    selectedCluster,
    metrics,
    slowQueries,
    alerts,
    snapshots,
    overviewStats,
    loading,
    error,
    totalConnections,
    totalClusters,
    testResult,
    syncResult,
    // Actions
    fetchOverview,
    fetchConnections,
    fetchConnection,
    createConnection,
    updateConnection,
    deleteConnection,
    testConnection,
    syncClusters,
    fetchClusters,
    fetchMetrics,
    fetchSlowQueries,
    fetchAlerts,
    fetchSnapshots,
    // Helpers
    selectConnection,
    selectCluster,
    clearError,
    clearTestResult,
    clearSyncResult,
  };
});

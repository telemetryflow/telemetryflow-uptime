import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { useAppStore } from '@/store/app';
import { dbMonitoringAwsRdsAuroraApi } from '@/api/db-monitoring-aws-rds-aurora';
import type {
  AuroraCluster,
  AuroraClusterListResult,
  AuroraTopology,
  AuroraMetricPoint,
  AuroraPerformanceInsights,
  AuroraServerlessStatus,
  AuroraGlobalDatabase,
  AuroraFeatures,
  AuroraEventListResult,
  AwsRdsAuroraOverviewStats,
} from '@/types/db-monitoring-aws-rds-aurora';

export const useDbAwsRdsAuroraStore = defineStore('db-aws-rds-aurora', () => {
  const clusters = ref<AuroraCluster[]>([]);
  const selectedCluster = ref<AuroraCluster | null>(null);
  const overview = ref<AwsRdsAuroraOverviewStats | null>(null);
  const topology = ref<AuroraTopology | null>(null);
  const metrics = ref<AuroraMetricPoint[]>([]);
  const performanceInsights = ref<AuroraPerformanceInsights | null>(null);
  const serverlessStatus = ref<AuroraServerlessStatus | null>(null);
  const globalDatabase = ref<AuroraGlobalDatabase | null>(null);
  const features = ref<AuroraFeatures | null>(null);
  const events = ref<AuroraEventListResult | null>(null);

  const total = ref(0);
  const currentPage = ref(1);
  const totalPages = ref(1);

  const loadingClusters = ref(false);
  const loadingOverview = ref(false);
  const loadingTopology = ref(false);
  const loadingMetrics = ref(false);
  const loadingPerformanceInsights = ref(false);
  const loadingServerless = ref(false);
  const loadingGlobalDatabase = ref(false);
  const loadingFeatures = ref(false);
  const loadingEvents = ref(false);
  const submitting = ref(false);
  const error = ref<string | null>(null);

  const appStore = useAppStore();
  const timeRange = computed(() => {
    const interval = appStore.globalInterval;
    const map: Record<string, string> = { '5m': '1h', '10m': '1h', '15m': '1h', '30m': '1h', '45m': '1h', '1h': '1h', '3h': '6h', '6h': '6h', '12h': '24h', '24h': '24h', '2d': '7d', '7d': '7d', '14d': '30d', '30d': '30d', '90d': '30d' };
    return map[interval] ?? '1h';
  });

  const healthyClusterCount = computed(() => clusters.value.filter((c) => c.clusterStatus === 'available').length);
  const warningClusterCount = computed(() => clusters.value.filter((c) => c.clusterStatus === 'modifying' || c.clusterStatus === 'upgrading').length);
  const criticalClusterCount = computed(() => clusters.value.filter((c) => c.clusterStatus === 'failed' || c.clusterStatus === 'failing-over').length);
  const serverlessClusterCount = computed(() => clusters.value.filter((c) => c.isServerlessV2).length);
  const globalClusterCount = computed(() => clusters.value.filter((c) => c.isGlobalDatabase).length);
  const totalInstanceCount = computed(() => clusters.value.reduce((sum, c) => sum + c.instanceCount, 0));

  function getTimeRangeDates() {
    const { start, end } = appStore.globalTimeRange;
    return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
  }

  async function fetchOverview(): Promise<AwsRdsAuroraOverviewStats> {
    loadingOverview.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsAuroraApi.getOverview();
      overview.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch overview';
      return null as any;
    } finally {
      loadingOverview.value = false;
    }
  }

  async function fetchClusters(params?: {
    page?: number;
    limit?: number;
    engineType?: string;
    status?: string;
  }): Promise<AuroraClusterListResult> {
    loadingClusters.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsAuroraApi.listClusters(params);
      clusters.value = result.clusters;
      total.value = result.total;
      currentPage.value = result.page;
      totalPages.value = result.totalPages;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch clusters';
      return null as any;
    } finally {
      loadingClusters.value = false;
    }
  }

  async function fetchClusterById(id: string): Promise<AuroraCluster> {
    loadingClusters.value = true;
    error.value = null;
    try {
      const cluster = await dbMonitoringAwsRdsAuroraApi.getCluster(id);
      selectedCluster.value = cluster;
      return cluster;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch cluster';
      return null as any;
    } finally {
      loadingClusters.value = false;
    }
  }

  async function registerCluster(payload: {
    clusterIdentifier: string;
    region: string;
    engineType: string;
    organizationId: string;
  }): Promise<{ id: string }> {
    submitting.value = true;
    error.value = null;
    try {
      return await dbMonitoringAwsRdsAuroraApi.registerCluster(payload);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to register cluster';
      throw e;
    } finally {
      submitting.value = false;
    }
  }

  async function deregisterCluster(id: string): Promise<void> {
    submitting.value = true;
    error.value = null;
    try {
      await dbMonitoringAwsRdsAuroraApi.deregisterCluster(id);
      clusters.value = clusters.value.filter((c) => c.id !== id);
      if (selectedCluster.value?.id === id) selectedCluster.value = null;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to deregister cluster';
      return null as any;
    } finally {
      submitting.value = false;
    }
  }

  async function fetchTopology(clusterId: string): Promise<AuroraTopology> {
    loadingTopology.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsAuroraApi.getTopology(clusterId);
      topology.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch topology';
      return null as any;
    } finally {
      loadingTopology.value = false;
    }
  }

  async function fetchMetrics(
    clusterId: string,
    params?: { metricName?: string; instanceIdentifier?: string; from?: string; to?: string },
  ): Promise<AuroraMetricPoint[]> {
    loadingMetrics.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsAuroraApi.getMetrics(clusterId, params);
      metrics.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch metrics';
      return null as any;
    } finally {
      loadingMetrics.value = false;
    }
  }

  async function fetchPerformanceInsights(clusterId: string): Promise<AuroraPerformanceInsights> {
    loadingPerformanceInsights.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsAuroraApi.getPerformanceInsights(clusterId);
      performanceInsights.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch performance insights';
      return null as any;
    } finally {
      loadingPerformanceInsights.value = false;
    }
  }

  async function fetchServerlessStatus(clusterId: string): Promise<AuroraServerlessStatus> {
    loadingServerless.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsAuroraApi.getServerlessStatus(clusterId);
      serverlessStatus.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch serverless status';
      return null as any;
    } finally {
      loadingServerless.value = false;
    }
  }

  async function fetchGlobalDatabase(clusterId: string): Promise<AuroraGlobalDatabase> {
    loadingGlobalDatabase.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsAuroraApi.getGlobalDatabase(clusterId);
      globalDatabase.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch global database info';
      return null as any;
    } finally {
      loadingGlobalDatabase.value = false;
    }
  }

  async function fetchFeatures(clusterId: string): Promise<AuroraFeatures> {
    loadingFeatures.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsAuroraApi.getFeatures(clusterId);
      features.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch features';
      return null as any;
    } finally {
      loadingFeatures.value = false;
    }
  }

  async function fetchEvents(clusterId: string, params?: { from?: string; to?: string; severity?: string }): Promise<AuroraEventListResult> {
    loadingEvents.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsAuroraApi.getEvents(clusterId, params);
      events.value = result;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch events';
      return null as any;
    } finally {
      loadingEvents.value = false;
    }
  }

  async function triggerBacktrack(clusterId: string, targetTimestamp: string, force?: boolean): Promise<{ status: string; message: string }> {
    submitting.value = true;
    error.value = null;
    try {
      return await dbMonitoringAwsRdsAuroraApi.triggerBacktrack(clusterId, { targetTimestamp, force });
    } catch (e: any) {
      error.value = e.message ?? 'Failed to trigger backtrack';
      throw e;
    } finally {
      submitting.value = false;
    }
  }

  async function triggerFailover(clusterId: string, targetInstanceIdentifier: string, type: 'planned' | 'unplanned'): Promise<{ status: string; message: string }> {
    submitting.value = true;
    error.value = null;
    try {
      return await dbMonitoringAwsRdsAuroraApi.triggerFailover(clusterId, { targetInstanceIdentifier, type });
    } catch (e: any) {
      error.value = e.message ?? 'Failed to trigger failover';
      throw e;
    } finally {
      submitting.value = false;
    }
  }

  async function syncTopology(clusterId: string): Promise<{ status: string; message: string }> {
    submitting.value = true;
    error.value = null;
    try {
      return await dbMonitoringAwsRdsAuroraApi.syncTopology(clusterId);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to sync topology';
      throw e;
    } finally {
      submitting.value = false;
    }
  }

  function selectCluster(cluster: AuroraCluster | null) {
    selectedCluster.value = cluster;
  }

  return {
    clusters,
    selectedCluster,
    overview,
    topology,
    metrics,
    performanceInsights,
    serverlessStatus,
    globalDatabase,
    features,
    events,
    total,
    currentPage,
    totalPages,
    loadingClusters,
    loadingOverview,
    loadingTopology,
    loadingMetrics,
    loadingPerformanceInsights,
    loadingServerless,
    loadingGlobalDatabase,
    loadingFeatures,
    loadingEvents,
    submitting,
    error,
    timeRange,
    healthyClusterCount,
    warningClusterCount,
    criticalClusterCount,
    serverlessClusterCount,
    globalClusterCount,
    totalInstanceCount,
    fetchOverview,
    fetchClusters,
    fetchClusterById,
    registerCluster,
    deregisterCluster,
    fetchTopology,
    fetchMetrics,
    fetchPerformanceInsights,
    fetchServerlessStatus,
    fetchGlobalDatabase,
    fetchFeatures,
    fetchEvents,
    triggerBacktrack,
    triggerFailover,
    syncTopology,
    selectCluster,
    getTimeRangeDates,
  };
});

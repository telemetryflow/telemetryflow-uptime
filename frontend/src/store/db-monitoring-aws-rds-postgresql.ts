import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { dbMonitoringAwsRdsPostgresqlApi } from '@/api/db-monitoring-aws-rds-postgresql';
import type {
  AwsRdsPostgresqlCredential,
  AwsRdsPostgresqlInstance,
  AwsRdsPostgresqlMetricSeries,
  AwsRdsPostgresqlQueryEntry,
  AwsRdsPostgresqlEvent,
  AwsRdsPostgresqlPIResult,
  AwsRdsPostgresqlOverviewStats,
  AwsRdsPostgresqlReplicaInfo,
} from '@/types/db-monitoring-aws-rds-postgresql';

export const useDbAwsRdsPostgresqlStore = defineStore('db-aws-rds-postgresql', () => {
  const credentials = ref<AwsRdsPostgresqlCredential[]>([]);
  const instances = ref<AwsRdsPostgresqlInstance[]>([]);
  const selectedInstance = ref<AwsRdsPostgresqlInstance | null>(null);
  const metrics = ref<AwsRdsPostgresqlMetricSeries[]>([]);
  const queries = ref<AwsRdsPostgresqlQueryEntry[]>([]);
  const slowQueries = ref<AwsRdsPostgresqlQueryEntry[]>([]);
  const events = ref<AwsRdsPostgresqlEvent[]>([]);
  const piData = ref<AwsRdsPostgresqlPIResult[]>([]);
  const replicas = ref<AwsRdsPostgresqlReplicaInfo[]>([]);
  const overview = ref<AwsRdsPostgresqlOverviewStats | null>(null);

  const loading = ref(false);
  const loadingCredentials = ref(false);
  const loadingInstances = ref(false);
  const loadingMetrics = ref(false);
  const loadingQueries = ref(false);
  const loadingSlowQueries = ref(false);
  const loadingEvents = ref(false);
  const loadingPI = ref(false);
  const loadingReplicas = ref(false);
  const loadingOverview = ref(false);
  const error = ref<string | null>(null);

  let refreshTimer: ReturnType<typeof setInterval> | null = null;

  const activeInstances = computed(() =>
    instances.value.filter((i) => i.status === 'available' && i.collectionEnabled),
  );

  const replicaInstances = computed(() =>
    instances.value.filter((i) => i.readReplicaSourceIdentifier),
  );

  const instanceById = computed(() => {
    const map = new Map<string, AwsRdsPostgresqlInstance>();
    instances.value.forEach((i) => map.set(i.id, i));
    return map;
  });

  async function loadCredentials() {
    loadingCredentials.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsPostgresqlApi.listCredentials();
      credentials.value = result.credentials;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load credentials';
    } finally {
      loadingCredentials.value = false;
    }
  }

  async function loadInstances() {
    loadingInstances.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsPostgresqlApi.listInstances();
      instances.value = result.instances;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load instances';
    } finally {
      loadingInstances.value = false;
    }
  }

  async function selectInstance(instance: AwsRdsPostgresqlInstance | null) {
    selectedInstance.value = instance;
    if (instance) {
      await Promise.all([
        loadMetrics(instance.id),
        loadQueries(instance.id),
      ]);
    }
  }

  async function loadMetrics(instanceId: string) {
    loadingMetrics.value = true;
    error.value = null;
    try {
      metrics.value = await dbMonitoringAwsRdsPostgresqlApi.getMetrics(instanceId);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load metrics';
    } finally {
      loadingMetrics.value = false;
    }
  }

  async function loadQueries(instanceId: string) {
    loadingQueries.value = true;
    error.value = null;
    try {
      queries.value = await dbMonitoringAwsRdsPostgresqlApi.getQueries(instanceId);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load queries';
    } finally {
      loadingQueries.value = false;
    }
  }

  async function loadSlowQueries(instanceId: string) {
    loadingSlowQueries.value = true;
    error.value = null;
    try {
      slowQueries.value = await dbMonitoringAwsRdsPostgresqlApi.getSlowQueries(instanceId);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load slow queries';
    } finally {
      loadingSlowQueries.value = false;
    }
  }

  async function loadEvents(instanceId: string) {
    loadingEvents.value = true;
    error.value = null;
    try {
      events.value = await dbMonitoringAwsRdsPostgresqlApi.getEvents(instanceId);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load events';
    } finally {
      loadingEvents.value = false;
    }
  }

  async function loadPerformanceInsights(instanceId: string) {
    loadingPI.value = true;
    error.value = null;
    try {
      piData.value = await dbMonitoringAwsRdsPostgresqlApi.getPerformanceInsights(instanceId);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load performance insights';
    } finally {
      loadingPI.value = false;
    }
  }

  async function loadReplicas(instanceId: string) {
    loadingReplicas.value = true;
    error.value = null;
    try {
      replicas.value = await dbMonitoringAwsRdsPostgresqlApi.getReplicas(instanceId);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load replicas';
    } finally {
      loadingReplicas.value = false;
    }
  }

  async function loadOverview() {
    loadingOverview.value = true;
    error.value = null;
    try {
      overview.value = await dbMonitoringAwsRdsPostgresqlApi.getOverview();
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load overview';
    } finally {
      loadingOverview.value = false;
    }
  }

  async function refreshAll() {
    loading.value = true;
    error.value = null;
    try {
      await Promise.all([loadOverview(), loadInstances()]);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to refresh data';
    } finally {
      loading.value = false;
    }
  }

  function startAutoRefresh(intervalMs = 60_000) {
    stopAutoRefresh();
    refreshTimer = setInterval(() => {
      refreshAll();
    }, intervalMs);
  }

  function stopAutoRefresh() {
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
  }

  return {
    credentials,
    instances,
    selectedInstance,
    metrics,
    queries,
    slowQueries,
    events,
    piData,
    replicas,
    overview,
    loading,
    loadingCredentials,
    loadingInstances,
    loadingMetrics,
    loadingQueries,
    loadingSlowQueries,
    loadingEvents,
    loadingPI,
    loadingReplicas,
    loadingOverview,
    error,
    activeInstances,
    replicaInstances,
    instanceById,
    loadCredentials,
    loadInstances,
    selectInstance,
    loadMetrics,
    loadQueries,
    loadSlowQueries,
    loadEvents,
    loadPerformanceInsights,
    loadReplicas,
    loadOverview,
    refreshAll,
    startAutoRefresh,
    stopAutoRefresh,
  };
});

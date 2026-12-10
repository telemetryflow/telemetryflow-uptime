import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { dbMonitoringAwsRdsMysqlApi } from '@/api/db-monitoring-aws-rds-mysql';
import type {
  AwsCredential,
  AwsRdsMysqlInstance,
  RdsMysqlMetricPoint,
  RdsMysqlQueryEntry,
  RdsMysqlEvent,
  RdsMysqlPiMetric,
  AwsRdsMysqlOverviewStats,
} from '@/types/db-monitoring-aws-rds-mysql';

export const useDbAwsRdsMysqlStore = defineStore('db-aws-rds-mysql', () => {
  const credentials = ref<AwsCredential[]>([]);
  const instances = ref<AwsRdsMysqlInstance[]>([]);
  const selectedInstance = ref<AwsRdsMysqlInstance | null>(null);
  const metrics = ref<RdsMysqlMetricPoint[]>([]);
  const queries = ref<RdsMysqlQueryEntry[]>([]);
  const slowQueries = ref<RdsMysqlQueryEntry[]>([]);
  const events = ref<RdsMysqlEvent[]>([]);
  const piData = ref<RdsMysqlPiMetric[]>([]);
  const overview = ref<AwsRdsMysqlOverviewStats | null>(null);

  const loading = ref(false);
  const loadingMetrics = ref(false);
  const loadingQueries = ref(false);
  const loadingEvents = ref(false);
  const loadingPi = ref(false);
  const error = ref<string | null>(null);

  const activeInstances = computed(() => instances.value.filter((i) => i.collectionEnabled));
  const replicaInstances = computed(() => instances.value.filter((i) => i.isReadReplica));
  const instanceById = computed(() => (id: string) => instances.value.find((i) => i.id === id));

  async function loadCredentials() {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsMysqlApi.listCredentials();
      credentials.value = result.items;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load credentials';
    } finally {
      loading.value = false;
    }
  }

  async function loadInstances(params?: { status?: string; engine?: string }) {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsMysqlApi.listInstances(params);
      instances.value = result.items;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load instances';
    } finally {
      loading.value = false;
    }
  }

  async function selectInstance(instance: AwsRdsMysqlInstance | null) {
    selectedInstance.value = instance;
    if (instance) {
      await Promise.allSettled([
        loadMetrics(instance.id),
        loadQueries(instance.id),
        loadEvents(instance.id),
        loadPerformanceInsights(instance.id),
      ]);
    }
  }

  async function loadMetrics(instanceId: string, metricNames?: string[]) {
    loadingMetrics.value = true;
    error.value = null;
    try {
      const end = new Date().toISOString();
      const start = new Date(Date.now() - 3600_000).toISOString();
      const names = metricNames ?? ['CPUUtilization', 'DatabaseConnections', 'FreeableMemory', 'ReadIOPS', 'WriteIOPS'];
      metrics.value = await dbMonitoringAwsRdsMysqlApi.getMetrics(instanceId, names, start, end);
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
      const result = await dbMonitoringAwsRdsMysqlApi.getQueries(instanceId);
      queries.value = result.items;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load queries';
    } finally {
      loadingQueries.value = false;
    }
  }

  async function loadSlowQueries(instanceId: string) {
    loadingQueries.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsMysqlApi.getSlowQueries(instanceId);
      slowQueries.value = result.items;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load slow queries';
    } finally {
      loadingQueries.value = false;
    }
  }

  async function loadEvents(instanceId: string) {
    loadingEvents.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsRdsMysqlApi.getEvents(instanceId);
      events.value = result.items;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load events';
    } finally {
      loadingEvents.value = false;
    }
  }

  async function loadPerformanceInsights(instanceId: string) {
    loadingPi.value = true;
    error.value = null;
    try {
      const end = new Date().toISOString();
      const start = new Date(Date.now() - 3600_000).toISOString();
      piData.value = await dbMonitoringAwsRdsMysqlApi.getPerformanceInsights(instanceId, start, end);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load performance insights';
    } finally {
      loadingPi.value = false;
    }
  }

  async function loadOverview() {
    loading.value = true;
    error.value = null;
    try {
      overview.value = await dbMonitoringAwsRdsMysqlApi.getOverviewStats();
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load overview';
    } finally {
      loading.value = false;
    }
  }

  async function refreshAll() {
    await Promise.allSettled([loadOverview(), loadInstances()]);
    if (selectedInstance.value) {
      await selectInstance(selectedInstance.value);
    }
  }

  return {
    credentials, instances, selectedInstance, metrics, queries, slowQueries,
    events, piData, overview, loading, loadingMetrics, loadingQueries,
    loadingEvents, loadingPi, error,
    activeInstances, replicaInstances, instanceById,
    loadCredentials, loadInstances, selectInstance, loadMetrics,
    loadQueries, loadSlowQueries, loadEvents, loadPerformanceInsights,
    loadOverview, refreshAll,
  };
});

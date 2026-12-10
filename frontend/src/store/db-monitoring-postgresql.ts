import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { useAppStore } from '@/store/app';
import { dbMonitoringPostgresqlApi } from '@/api/db-monitoring-postgresql';
import { dbMonitoringInventoryApi } from '@/api/db-monitoring-inventory';
import type {
  DatabaseInstance,
  PostgreSQLInstanceStatus,
  PostgreSQLOverview,
  MetricTimeSeries,
  QueryPerformance,
  QueryExplain,
  TableStat,
  IndexStat,
  VacuumStatus,
  ReplicationStatus,
  LockInfo,
  MetricsQueryParams,
  QueriesQueryParams,
  TablesQueryParams,
  IndexesQueryParams,
} from '@/types/db-monitoring-postgresql';

export const useDbPostgresqlStore = defineStore('db-postgresql', () => {
  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------

  const instances = ref<DatabaseInstance[]>([]);
  const currentInstance = ref<DatabaseInstance | null>(null);
  const overview = ref<PostgreSQLOverview | null>(null);
  const metrics = ref<MetricTimeSeries[]>([]);
  const queries = ref<QueryPerformance[]>([]);
  const currentQueryExplain = ref<QueryExplain | null>(null);
  const tableStats = ref<TableStat[]>([]);
  const indexStats = ref<IndexStat[]>([]);
  const vacuumStatus = ref<VacuumStatus | null>(null);
  const replicationStatus = ref<ReplicationStatus | null>(null);
  const lockInfo = ref<LockInfo | null>(null);

  // Pagination
  const instancesTotal = ref(0);
  const queriesTotal = ref(0);
  const tablesTotal = ref(0);
  const indexesTotal = ref(0);

  // Loading flags
  const loadingInstances = ref(false);
  const loadingOverview = ref(false);
  const loadingMetrics = ref(false);
  const loadingQueries = ref(false);
  const loadingQueryExplain = ref(false);
  const loadingTables = ref(false);
  const loadingIndexes = ref(false);
  const loadingVacuum = ref(false);
  const loadingReplication = ref(false);
  const loadingLocks = ref(false);
  const submitting = ref(false);

  const error = ref<string | null>(null);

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

  // Refresh
  const refreshInterval = ref<number>(30000);
  let refreshTimer: ReturnType<typeof setInterval> | null = null;

  // ---------------------------------------------------------------------------
  // Getters
  // ---------------------------------------------------------------------------

  const healthyInstances = computed(() => instances.value.filter((i) => i.status === 'healthy'));
  const degradedInstances = computed(() => instances.value.filter((i) => i.status === 'degraded'));
  const unreachableInstances = computed(() => instances.value.filter((i) => i.status === 'unreachable'));

  const healthyCount = computed(() => healthyInstances.value.length);
  const degradedCount = computed(() => degradedInstances.value.length);
  const unreachableCount = computed(() => unreachableInstances.value.length);

  const criticalAlerts = computed(() => overview.value?.recentAlerts.filter((a) => a.severity === 'critical') ?? []);

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  function getTimeRangeDates() {
    const { start, end } = appStore.globalTimeRange;
    return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
  }

  function clearCurrentInstance() {
    currentInstance.value = null;
    metrics.value = [];
    queries.value = [];
    currentQueryExplain.value = null;
    tableStats.value = [];
    indexStats.value = [];
    vacuumStatus.value = null;
    replicationStatus.value = null;
    lockInfo.value = null;
  }

  function resetError() {
    error.value = null;
  }

  // ---------------------------------------------------------------------------
  // Actions — Instances
  // ---------------------------------------------------------------------------

  async function fetchInstances(params?: Record<string, unknown>) {
    loadingInstances.value = true;
    error.value = null;
    try {
      // Pull instances from the unified inventory API filtered by type=postgresql.
      // This is the single source of truth — instances registered via the Inventory
      // wizard appear here immediately without a separate registration step.
      const inventoryResult = await dbMonitoringInventoryApi.listInstances({
        type: 'postgresql',
        ...(params ?? {}),
      });

      // Map inventory DatabaseInstance shape → postgresql DatabaseInstance shape
      instances.value = (inventoryResult.instances ?? []).map((inv: any) => ({
        id: inv.id,
        name: inv.name,
        displayName: inv.displayName,
        type: inv.type,
        host: inv.host,
        port: inv.port,
        databaseName: inv.databaseName,
        version: inv.version,
        provider: inv.provider,
        region: inv.region,
        environment: inv.environment,
        status: mapInventoryStatus(inv.status),
        connectionConfig: inv.connectionConfig ?? {},
        collectionConfig: inv.collectionConfig ?? {},
        lastSeenAt: inv.lastSeenAt,
        metadata: inv.metadata ?? {},
        tags: inv.tags ?? {},
        organizationId: inv.organizationId,
        workspaceId: inv.workspaceId,
        createdAt: inv.createdAt,
        updatedAt: inv.updatedAt,
      }));
      instancesTotal.value = inventoryResult.total ?? instances.value.length;
      return { instances: instances.value, total: instancesTotal.value };
    } catch (e: any) {
      error.value = e.message;
      // Fallback to postgresql-specific endpoint if inventory fails
      try {
        const result = await dbMonitoringPostgresqlApi.listInstances(params);
        instances.value = result.instances;
        instancesTotal.value = result.total;
        return result;
      } catch { /* ignore fallback error */ }
    } finally {
      loadingInstances.value = false;
    }
  }

  /** Map inventory status strings to postgresql module status strings */
  function mapInventoryStatus(status: string): PostgreSQLInstanceStatus {
    const map: Record<string, PostgreSQLInstanceStatus> = {
      online: 'healthy',
      offline: 'unreachable',
      degraded: 'degraded',
      maintenance: 'unknown',
      unknown: 'unknown',
    };
    return map[status] ?? 'unknown';
  }

  async function fetchInstance(id: string) {
    loadingInstances.value = true;
    try {
      // Try postgresql-specific endpoint first; fall back to inventory API
      // (instance was registered via inventory wizard → lives in database_instances table)
      try {
        currentInstance.value = await dbMonitoringPostgresqlApi.getInstance(id);
      } catch (pgErr: any) {
        if (pgErr?.response?.status === 404 || pgErr?.status === 404) {
          // Not in db_pg_instances — load from inventory and map to postgresql shape
          const invInst = await dbMonitoringInventoryApi.getInstance(id);
          if (invInst) {
            currentInstance.value = {
              id: invInst.id,
              name: invInst.name,
              displayName: (invInst as any).displayName,
              type: invInst.type,
              host: invInst.host,
              port: invInst.port,
              databaseName: (invInst as any).databaseName,
              version: (invInst as any).version,
              provider: invInst.provider,
              region: (invInst as any).region,
              environment: (invInst as any).environment,
              status: mapInventoryStatus((invInst as any).status ?? 'unknown'),
              connectionConfig: (invInst as any).connectionConfig ?? {},
              collectionConfig: (invInst as any).collectionConfig ?? {},
              lastSeenAt: (invInst as any).lastSeenAt,
              metadata: (invInst as any).metadata ?? {},
              tags: (invInst as any).tags ?? {},
              organizationId: invInst.organizationId,
              workspaceId: (invInst as any).workspaceId,
              createdAt: (invInst as any).createdAt,
              updatedAt: (invInst as any).updatedAt,
            } as any;
          }
        } else {
          throw pgErr;
        }
      }
      return currentInstance.value;
    } finally {
      loadingInstances.value = false;
    }
  }

  async function createInstance(payload: Parameters<typeof dbMonitoringPostgresqlApi.createInstance>[0]) {
    submitting.value = true;
    try {
      return await dbMonitoringPostgresqlApi.createInstance(payload);
    } finally {
      submitting.value = false;
    }
  }

  async function updateInstance(id: string, payload: Parameters<typeof dbMonitoringPostgresqlApi.updateInstance>[1]) {
    submitting.value = true;
    try {
      const updated = await dbMonitoringPostgresqlApi.updateInstance(id, payload);
      if (currentInstance.value?.id === id) currentInstance.value = updated;
      return updated;
    } finally {
      submitting.value = false;
    }
  }

  async function deleteInstance(id: string) {
    await dbMonitoringPostgresqlApi.deleteInstance(id);
    instances.value = instances.value.filter((i) => i.id !== id);
    instancesTotal.value = Math.max(0, instancesTotal.value - 1);
    if (currentInstance.value?.id === id) clearCurrentInstance();
  }

  async function testConnection(id: string) {
    return dbMonitoringPostgresqlApi.testConnection(id);
  }

  // ---------------------------------------------------------------------------
  // Actions — Overview
  // ---------------------------------------------------------------------------

  async function fetchOverview() {
    loadingOverview.value = true;
    try {
      overview.value = await dbMonitoringPostgresqlApi.getOverview();
      return overview.value;
    } finally {
      loadingOverview.value = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Actions — Metrics
  // ---------------------------------------------------------------------------

  async function fetchMetrics(instanceId: string, params?: MetricsQueryParams) {
    loadingMetrics.value = true;
    try {
      metrics.value = await dbMonitoringPostgresqlApi.getMetrics(instanceId, params);
      return metrics.value;
    } finally {
      loadingMetrics.value = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Actions — Queries
  // ---------------------------------------------------------------------------

  async function fetchQueries(instanceId: string, params?: QueriesQueryParams) {
    loadingQueries.value = true;
    try {
      const result = await dbMonitoringPostgresqlApi.getQueries(instanceId, params);
      queries.value = result.queries;
      queriesTotal.value = result.total;
      return result;
    } finally {
      loadingQueries.value = false;
    }
  }

  async function fetchQueryExplain(instanceId: string, queryid: string) {
    loadingQueryExplain.value = true;
    try {
      currentQueryExplain.value = await dbMonitoringPostgresqlApi.getQueryExplain(instanceId, queryid);
      return currentQueryExplain.value;
    } finally {
      loadingQueryExplain.value = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Actions — Tables
  // ---------------------------------------------------------------------------

  async function fetchTables(instanceId: string, params?: TablesQueryParams) {
    loadingTables.value = true;
    try {
      const result = await dbMonitoringPostgresqlApi.getTables(instanceId, params);
      tableStats.value = result.tables;
      tablesTotal.value = result.total;
      return result;
    } finally {
      loadingTables.value = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Actions — Indexes
  // ---------------------------------------------------------------------------

  async function fetchIndexes(instanceId: string, params?: IndexesQueryParams) {
    loadingIndexes.value = true;
    try {
      const result = await dbMonitoringPostgresqlApi.getIndexes(instanceId, params);
      indexStats.value = result.indexes;
      indexesTotal.value = result.total;
      return result;
    } finally {
      loadingIndexes.value = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Actions — Vacuum
  // ---------------------------------------------------------------------------

  async function fetchVacuumStatus(instanceId: string) {
    loadingVacuum.value = true;
    try {
      vacuumStatus.value = await dbMonitoringPostgresqlApi.getVacuumStatus(instanceId);
      return vacuumStatus.value;
    } finally {
      loadingVacuum.value = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Actions — Replication
  // ---------------------------------------------------------------------------

  async function fetchReplication(instanceId: string) {
    loadingReplication.value = true;
    try {
      replicationStatus.value = await dbMonitoringPostgresqlApi.getReplication(instanceId);
      return replicationStatus.value;
    } finally {
      loadingReplication.value = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Actions — Locks
  // ---------------------------------------------------------------------------

  async function fetchLocks(instanceId: string) {
    loadingLocks.value = true;
    try {
      lockInfo.value = await dbMonitoringPostgresqlApi.getLocks(instanceId);
      return lockInfo.value;
    } finally {
      loadingLocks.value = false;
    }
  }

  // ---------------------------------------------------------------------------
  // Auto-refresh
  // ---------------------------------------------------------------------------

  function startAutoRefresh(intervalMs = 30000) {
    stopAutoRefresh();
    refreshInterval.value = intervalMs;
    refreshTimer = setInterval(() => {
      if (currentInstance.value) {
        const { from, to } = getTimeRangeDates();
        fetchMetrics(currentInstance.value.id, { from, to, step: step.value });
      }
    }, intervalMs);
  }

  function stopAutoRefresh() {
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
  }

  return {
    // State
    instances,
    currentInstance,
    overview,
    metrics,
    queries,
    currentQueryExplain,
    tableStats,
    indexStats,
    vacuumStatus,
    replicationStatus,
    lockInfo,
    instancesTotal,
    queriesTotal,
    tablesTotal,
    indexesTotal,
    loadingInstances,
    loadingOverview,
    loadingMetrics,
    loadingQueries,
    loadingQueryExplain,
    loadingTables,
    loadingIndexes,
    loadingVacuum,
    loadingReplication,
    loadingLocks,
    submitting,
    error,
    timeRange,
    step,
    refreshInterval,

    // Getters
    healthyInstances,
    degradedInstances,
    unreachableInstances,
    healthyCount,
    degradedCount,
    unreachableCount,
    criticalAlerts,

    // Actions — Instances
    fetchInstances,
    fetchInstance,
    createInstance,
    updateInstance,
    deleteInstance,
    testConnection,
    clearCurrentInstance,

    // Actions — Overview
    fetchOverview,

    // Actions — Metrics
    fetchMetrics,

    // Actions — Queries
    fetchQueries,
    fetchQueryExplain,

    // Actions — Tables
    fetchTables,

    // Actions — Indexes
    fetchIndexes,

    // Actions — Vacuum
    fetchVacuumStatus,

    // Actions — Replication
    fetchReplication,

    // Actions — Locks
    fetchLocks,

    // Helpers
    getTimeRangeDates,
    resetError,
    startAutoRefresh,
    stopAutoRefresh,
  };
});

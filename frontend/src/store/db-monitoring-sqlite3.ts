import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { useAppStore } from '@/store/app';
import { dbMonitoringSqlite3Api } from '@/api/db-monitoring-sqlite3';
import type {
  Sqlite3Database,
  Sqlite3DatabaseListResult,
  Sqlite3OverviewStats,
  Sqlite3MetricsResponse,
  Sqlite3TablesResponse,
  Sqlite3PragmaResponse,
  Sqlite3IntegrityResponse,
  Sqlite3LocksResponse,
  MetricsQueryParams,
} from '@/types/db-monitoring-sqlite3';

export const useDbSqlite3Store = defineStore('db-sqlite3', () => {
  const databases = ref<Sqlite3Database[]>([]);
  const selectedDatabase = ref<Sqlite3Database | null>(null);
  const overview = ref<Sqlite3OverviewStats | null>(null);
  const metrics = ref<Sqlite3MetricsResponse | null>(null);
  const tables = ref<Sqlite3TablesResponse | null>(null);
  const pragmas = ref<Sqlite3PragmaResponse | null>(null);
  const integrity = ref<Sqlite3IntegrityResponse | null>(null);
  const locks = ref<Sqlite3LocksResponse | null>(null);

  const total = ref(0);
  const currentPage = ref(1);
  const totalPages = ref(1);

  const loadingDatabases = ref(false);
  const loadingOverview = ref(false);
  const loadingMetrics = ref(false);
  const loadingTables = ref(false);
  const loadingPragmas = ref(false);
  const loadingIntegrity = ref(false);
  const loadingLocks = ref(false);
  const submitting = ref(false);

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

  const healthyCount = computed(() => databases.value.filter((d) => d.status === 'healthy').length);
  const warningCount = computed(() => databases.value.filter((d) => d.status === 'warning').length);
  const criticalCount = computed(() => databases.value.filter((d) => d.status === 'critical').length);
  const totalFileSize = computed(() => databases.value.reduce((sum, d) => sum + d.fileSize, 0));
  const walModeCount = computed(() => databases.value.filter((d) => d.journalMode === 'wal').length);

  function getTimeRangeDates() {
    const { start, end } = appStore.globalTimeRange;
    return { from: new Date(start).toISOString(), to: new Date(end).toISOString() };
  }

  async function fetchOverview(): Promise<Sqlite3OverviewStats> {
    loadingOverview.value = true;
    try {
      const result = await dbMonitoringSqlite3Api.getOverview();
      overview.value = result;
      return result;
    } finally {
      loadingOverview.value = false;
    }
  }

  async function fetchDatabases(params?: { status?: string; page?: number; limit?: number }): Promise<Sqlite3DatabaseListResult> {
    loadingDatabases.value = true;
    try {
      const result = await dbMonitoringSqlite3Api.getInstances(params);
      databases.value = result.databases;
      total.value = result.total;
      currentPage.value = result.page;
      totalPages.value = result.totalPages;
      return result;
    } finally {
      loadingDatabases.value = false;
    }
  }

  async function fetchDatabaseById(id: string): Promise<Sqlite3Database> {
    loadingDatabases.value = true;
    try {
      const db = await dbMonitoringSqlite3Api.getInstanceById(id);
      selectedDatabase.value = db;
      return db;
    } finally {
      loadingDatabases.value = false;
    }
  }

  async function createDatabase(payload: { name: string; filePath: string; fileSize?: number; journalMode?: string }): Promise<{ id: string }> {
    submitting.value = true;
    try {
      return await dbMonitoringSqlite3Api.createInstance(payload);
    } finally {
      submitting.value = false;
    }
  }

  async function updateDatabase(id: string, payload: Partial<Sqlite3Database>): Promise<void> {
    submitting.value = true;
    try {
      await dbMonitoringSqlite3Api.updateInstance(id, payload);
      if (selectedDatabase.value?.id === id) await fetchDatabaseById(id);
    } finally {
      submitting.value = false;
    }
  }

  async function deleteDatabase(id: string): Promise<void> {
    await dbMonitoringSqlite3Api.deleteInstance(id);
    databases.value = databases.value.filter((d) => d.id !== id);
    if (selectedDatabase.value?.id === id) selectedDatabase.value = null;
  }

  async function fetchMetrics(databaseId: string, params?: MetricsQueryParams): Promise<Sqlite3MetricsResponse> {
    loadingMetrics.value = true;
    try {
      const result = await dbMonitoringSqlite3Api.getMetrics(databaseId, params);
      metrics.value = result;
      return result;
    } finally {
      loadingMetrics.value = false;
    }
  }

  async function fetchTables(databaseId: string): Promise<Sqlite3TablesResponse> {
    loadingTables.value = true;
    try {
      const result = await dbMonitoringSqlite3Api.getTables(databaseId);
      tables.value = result;
      return result;
    } finally {
      loadingTables.value = false;
    }
  }

  async function fetchPragmas(databaseId: string): Promise<Sqlite3PragmaResponse> {
    loadingPragmas.value = true;
    try {
      const result = await dbMonitoringSqlite3Api.getPragmas(databaseId);
      pragmas.value = result;
      return result;
    } finally {
      loadingPragmas.value = false;
    }
  }

  async function fetchIntegrity(databaseId: string, from?: string, to?: string): Promise<Sqlite3IntegrityResponse> {
    loadingIntegrity.value = true;
    try {
      const result = await dbMonitoringSqlite3Api.getIntegrity(databaseId, from, to);
      integrity.value = result;
      return result;
    } finally {
      loadingIntegrity.value = false;
    }
  }

  async function triggerIntegrityCheck(databaseId: string, checkType: string): Promise<{ status: string; message: string }> {
    return await dbMonitoringSqlite3Api.triggerIntegrityCheck(databaseId, checkType);
  }

  async function fetchLocks(databaseId: string): Promise<Sqlite3LocksResponse> {
    loadingLocks.value = true;
    try {
      const result = await dbMonitoringSqlite3Api.getLocks(databaseId);
      locks.value = result;
      return result;
    } finally {
      loadingLocks.value = false;
    }
  }

  return {
    databases, selectedDatabase, overview, metrics, tables, pragmas, integrity, locks,
    total, currentPage, totalPages,
    loadingDatabases, loadingOverview, loadingMetrics, loadingTables,
    loadingPragmas, loadingIntegrity, loadingLocks, submitting,
    timeRange, step,
    healthyCount, warningCount, criticalCount, totalFileSize, walModeCount,
    fetchOverview, fetchDatabases, fetchDatabaseById,
    createDatabase, updateDatabase, deleteDatabase,
    fetchMetrics, fetchTables, fetchPragmas, fetchIntegrity,
    triggerIntegrityCheck, fetchLocks,
    getTimeRangeDates,
  };
});

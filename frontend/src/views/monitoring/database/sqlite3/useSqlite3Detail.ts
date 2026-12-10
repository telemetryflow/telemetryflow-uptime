/**
 * useSqlite3Detail — Composable owning ALL state/data logic for the
 * Sqlite3 Sqlite3InstanceDetailView page.
 *
 * Responsibilities:
 *  - Database (selectedDatabase) selection from the singleton Pinia store
 *  - Status tag type + formatBytes helpers (shared by header + tabs)
 *  - Navigation handler (back to database list)
 *  - Route-driven lifecycle (onMounted fetches db + tables to match the
 *    original behaviour where the default "overview" tab was shown but
 *    the "tables" payload was pre-loaded)
 *
 * Each non-overview tab component fetches its own slice on mount and
 * subscribes to the global time-range hook, mirroring the original
 * loadTabData(activeTab) + onTimeRangeChange contract via TfoVerticalTabs
 * slot remounting (only the active tab is mounted, so only it refetches).
 */
import { computed, onMounted, type ComputedRef } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDbSqlite3Store } from '@/store/db-monitoring-sqlite3';
import type { Sqlite3Database, Sqlite3DatabaseStatus } from '@/types/db-monitoring-sqlite3';

export type StatusTagType = 'success' | 'warning' | 'error' | 'default';

const STATUS_MAP: Record<Sqlite3DatabaseStatus, StatusTagType> = {
  healthy: 'success',
  warning: 'warning',
  critical: 'error',
  unknown: 'default',
};

/** Format a byte count as a human-readable string (B/KB/MB/GB/TB). */
export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export interface UseSqlite3DetailOptions {
  dbId: ComputedRef<string>;
}

export function useSqlite3Detail(options: UseSqlite3DetailOptions) {
  const { dbId } = options;

  const route = useRoute();
  const router = useRouter();
  const store = useDbSqlite3Store();

  const db = computed<Sqlite3Database | null>(() => store.selectedDatabase);

  const statusType = computed<StatusTagType>(() => {
    const s = db.value?.status;
    return s ? STATUS_MAP[s] ?? 'default' : 'default';
  });

  /** Effective db id: prop-derived, falling back to the route param. */
  const effectiveDbId = computed(() => dbId.value || (route.params.id as string));

  function goBack() {
    router.push('/db-monitoring/sqlite3/instances');
  }

  onMounted(async () => {
    const id = effectiveDbId.value;
    if (!id) return;
    await store.fetchDatabaseById(id);
    // Original onMounted pre-loaded the tables payload alongside the db
    // record even though the default tab was "overview". Preserve that.
    await store.fetchTables(id);
  });

  return {
    store,
    db,
    dbId: effectiveDbId,
    statusType,
    goBack,
  };
}

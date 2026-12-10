/**
 * useMariadbDetail — Composable owning ALL state/data logic for the
 * MariaDB InstanceDetailView page.
 *
 * Responsibilities:
 *  - Instance selection from the singleton Pinia store (with list fallback)
 *  - Stat panel value map (queryCache / aria / threadPool / columnStore /
 *    spider / fragmentation) keyed by DBM210xx registry codes
 *  - Status tag type derivation (healthy/warning/critical/unknown)
 *  - Route-driven lifecycle (onMounted fetch-all)
 *  - Global time-range change handler (refetch all engine metrics)
 *
 * Pure render helper statusColor is exported at module scope so
 * self-contained section components can import it directly. The
 * orchestrator wires this composable to TfoCard section components that
 * reuse the shared MySQL engine-section components.
 */
import { onMounted, computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDbMariadbStore } from '@/store/db-monitoring-mariadb';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import {
  useStatPanelsFromRegistry,
  type StatPanelValueMap,
} from '@/composables/useStatPanelsFromRegistry';
import type { MariadbInstance } from '@/types/db-monitoring-mariadb';

/** Tag type accepted by status badges. */
export type StatusTagType = 'success' | 'warning' | 'error' | 'default';

/** Map an instance status string to a tag type for the status badge. */
export function statusColor(s: string): StatusTagType {
  const map: Record<string, StatusTagType> = {
    healthy: 'success',
    warning: 'warning',
    critical: 'error',
    unknown: 'default',
  };
  return map[s] ?? 'default';
}

export interface UseMariadbDetailOptions {
  instanceId?: string;
}

export function useMariadbDetail(options: UseMariadbDetailOptions = {}) {
  const route = useRoute();
  const router = useRouter();
  const store = useDbMariadbStore();
  const { onTimeRangeChange } = useDbGlobalTimeRange();
  const id = options.instanceId ?? (route.params.id as string);

  const instance = computed<MariadbInstance | undefined>(
    () =>
      (store.instances.find((i: any) => i.id === id) as MariadbInstance) ??
      store.selectedInstance,
  );

  const statusTagType = computed<StatusTagType>(() =>
    statusColor(instance.value?.status ?? 'unknown'),
  );

  const STAT_PANEL_IDS = [
    'DBM21001',
    'DBM21002',
    'DBM21003',
    'DBM21004',
    'DBM21005',
    'DBM21006',
  ];
  const statValueMap: StatPanelValueMap = {
    DBM21001: computed(() =>
      store.queryCacheMetrics?.hitRatio != null
        ? `${(store.queryCacheMetrics.hitRatio * 100).toFixed(1)}%`
        : '--',
    ),
    DBM21002: computed(() =>
      store.ariaMetrics?.pagecacheHitRatio != null
        ? `${(store.ariaMetrics.pagecacheHitRatio * 100).toFixed(1)}%`
        : '--',
    ),
    DBM21003: computed(() =>
      store.threadPoolMetrics?.utilization != null
        ? `${(store.threadPoolMetrics.utilization * 100).toFixed(1)}%`
        : '--',
    ),
    DBM21004: computed(() => {
      const cs = store.columnStoreMetrics;
      if (!cs || !cs.extentTotal) return '--';
      return `${((cs.extentUsed / cs.extentTotal) * 100).toFixed(1)}%`;
    }),
    DBM21005: computed(() =>
      store.spiderMetrics?.connPoolUtilization != null
        ? `${(store.spiderMetrics.connPoolUtilization * 100).toFixed(1)}%`
        : '--',
    ),
    DBM21006: computed(() =>
      store.queryCacheMetrics?.fragmentation != null
        ? `${(store.queryCacheMetrics.fragmentation * 100).toFixed(1)}%`
        : '--',
    ),
  };
  const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

  function goBack() {
    router.back();
  }

  onMounted(async () => {
    await store.fetchInstances();
    const found = store.instances.find((i: any) => i.id === id);
    if (found) {
      store.selectInstance(found);
      store.fetchQueryCacheMetrics(id);
      store.fetchAriaMetrics(id);
      store.fetchThreadPoolMetrics(id);
      store.fetchColumnStoreMetrics(id);
      store.fetchSpiderMetrics(id);
      store.fetchReplicationChannels(id);
      store.fetchUserStats(id);
    }
  });

  onTimeRangeChange(() => {
    if (!id) return;
    store.fetchQueryCacheMetrics(id);
    store.fetchAriaMetrics(id);
    store.fetchThreadPoolMetrics(id);
    store.fetchColumnStoreMetrics(id);
    store.fetchSpiderMetrics(id);
    store.fetchReplicationChannels(id);
    store.fetchUserStats(id);
  });

  return {
    store,
    id,
    instance,
    statusTagType,
    panels,
    goBack,
  };
}

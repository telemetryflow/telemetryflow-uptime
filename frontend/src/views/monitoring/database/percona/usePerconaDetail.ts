/**
 * usePerconaDetail — Composable owning ALL state/data logic for the
 * Percona InstanceDetailView page.
 *
 * Responsibilities:
 *  - Instance selection from the singleton Pinia store (with list fallback)
 *  - Stat panel value map (QRT p95 / PXC health / threadPool / xtrabackup /
 *    audit / flowControlImpact) keyed by DBM220xx registry codes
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
import { useDbPerconaStore } from '@/store/db-monitoring-percona';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import {
  useStatPanelsFromRegistry,
  type StatPanelValueMap,
} from '@/composables/useStatPanelsFromRegistry';
import type { PerconaInstance } from '@/types/db-monitoring-percona';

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

export interface UsePerconaDetailOptions {
  instanceId?: string;
}

export function usePerconaDetail(options: UsePerconaDetailOptions = {}) {
  const route = useRoute();
  const router = useRouter();
  const store = useDbPerconaStore();
  const { onTimeRangeChange } = useDbGlobalTimeRange();
  const id = options.instanceId ?? (route.params.id as string);

  const instance = computed<PerconaInstance | undefined>(
    () =>
      (store.instances.find((i: any) => i.id === id) as PerconaInstance) ??
      store.selectedInstance,
  );

  const statusTagType = computed<StatusTagType>(() =>
    statusColor(instance.value?.status ?? 'unknown'),
  );

  const STAT_PANEL_IDS = [
    'DBM22001',
    'DBM22002',
    'DBM22003',
    'DBM22004',
    'DBM22005',
    'DBM22006',
  ];
  const statValueMap: StatPanelValueMap = {
    DBM22001: computed(() =>
      store.queryResponseTimeMetrics?.p95 != null
        ? `${store.queryResponseTimeMetrics.p95.toFixed(1)} ms`
        : '--',
    ),
    DBM22002: computed(() =>
      store.pxcClusterMetrics?.clusterHealth != null
        ? `${(store.pxcClusterMetrics.clusterHealth * 100).toFixed(0)}%`
        : '--',
    ),
    DBM22003: computed(() =>
      store.threadPoolMetrics?.utilization != null
        ? `${(store.threadPoolMetrics.utilization * 100).toFixed(1)}%`
        : '--',
    ),
    DBM22004: computed(
      () => store.xtraBackupMetrics?.changedPages?.toLocaleString() ?? '--',
    ),
    DBM22005: computed(
      () => store.auditMetrics?.eventsWritten?.toLocaleString() ?? '--',
    ),
    DBM22006: computed(() =>
      store.pxcClusterMetrics?.flowControlImpact != null
        ? `${(store.pxcClusterMetrics.flowControlImpact * 100).toFixed(2)}%`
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
      store.fetchQueryResponseTime(id);
      store.fetchPXCClusterStatus(id);
      store.fetchThreadPoolMetrics(id);
      store.fetchXtraBackupMetrics(id);
      store.fetchAuditMetrics(id);
      store.fetchUserStats(id);
    }
  });

  onTimeRangeChange(() => {
    if (!id) return;
    store.fetchQueryResponseTime(id);
    store.fetchPXCClusterStatus(id);
    store.fetchThreadPoolMetrics(id);
    store.fetchXtraBackupMetrics(id);
    store.fetchAuditMetrics(id);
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

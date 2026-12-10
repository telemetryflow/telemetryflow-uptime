/**
 * useAuroraDetail — Composable owning ALL state + data logic for the
 * Aurora InstanceDetailView page.
 *
 * Responsibilities:
 *  - Route param (`clusterId`) derivation + cluster selection
 *  - Lazy data loading (cluster / topology / metrics) on mount + route change
 *  - Tab-driven fetch (performance / serverless / global / events)
 *  - Global time-range sync (re-fetch metrics on range / refresh change)
 *  - Navigation handlers (back, instance click, topology sync)
 *
 * Pure render helpers (`statusTagType`, `formatNumber`, `latestMetric`, ...)
 * are exported at module level so self-contained section components can import
 * them directly without prop-drilling functions. The composable does NOT own
 * navigation side-effects beyond providing the handler — the orchestrator wires
 * it to the router.
 */
import { ref, computed, onMounted, watch, type ComputedRef, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useDbAwsRdsAuroraStore } from '@/store/db-monitoring-aws-rds-aurora';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import type {
  AuroraCluster,
  AuroraInstance,
  AuroraMetricPoint,
} from '@/types/db-monitoring-aws-rds-aurora';

export type TagType = 'success' | 'error' | 'info' | 'warning' | 'default' | 'primary';

/* -------------------------------------------------------------------------- */
/* Module-level pure render helpers (imported directly by section components) */
/* -------------------------------------------------------------------------- */

export function statusTagType(status: string): TagType {
  if (status === 'available') return 'success';
  if (['modifying', 'backing-up', 'upgrading'].includes(status)) return 'warning';
  if (status === 'failed') return 'error';
  return 'default';
}

export function engineTagType(engineType: string): TagType {
  return engineType === 'aurora-mysql' ? 'info' : 'success';
}

export function directionTagType(direction: string): TagType {
  return direction === 'up' ? 'warning' : 'success';
}

export function replicationTagType(status: string): TagType {
  return status === 'healthy' ? 'success' : 'warning';
}

export function failoverTypeTag(type: string): TagType {
  return type === 'planned' ? 'info' : 'error';
}

export function severityTagType(severity: string): TagType {
  if (severity === 'critical') return 'error';
  if (severity === 'warning') return 'warning';
  return 'info';
}

export function impactTagType(impact: string): TagType {
  if (impact === 'high') return 'error';
  if (impact === 'medium') return 'warning';
  return 'info';
}

export function formatNumber(val: number | undefined, decimals = 1): string {
  if (val === undefined) return '--';
  return val.toFixed(decimals);
}

/** Extract the latest avg value for a given metric name from a points array. */
export function latestMetric(
  metrics: AuroraMetricPoint[],
  metricName: string,
): number | undefined {
  const points = metrics.filter((m) => m.metricName === metricName);
  if (points.length === 0) return undefined;
  return points[points.length - 1].avgValue;
}

/* -------------------------------------------------------------------------- */
/* Composable                                                                  */
/* -------------------------------------------------------------------------- */

export interface UseAuroraDetailReturn {
  clusterId: ComputedRef<string>;
  cluster: ComputedRef<AuroraCluster | null>;
  store: ReturnType<typeof useDbAwsRdsAuroraStore>;
  activeTab: Ref<string>;
  goBack: () => void;
  handleInstanceClick: (instance: AuroraInstance) => void;
  onTabChange: (tab: string) => void;
  syncTopology: () => void;
  loadData: () => Promise<void>;
}

export function useAuroraDetail(): UseAuroraDetailReturn {
  const route = useRoute();
  const router = useRouter();
  const store = useDbAwsRdsAuroraStore();
  const { onTimeRangeChange } = useDbGlobalTimeRange();

  const clusterId = computed(() => route.params.id as string);
  const cluster = computed(() => store.selectedCluster);
  const activeTab = ref('overview');

  function goBack() {
    router.push('/db-monitoring/aws-rds-aurora/clusters');
  }

  function handleInstanceClick(_instance: AuroraInstance) {
    // Future: navigate to instance-specific detail.
    // (Previously logged the instance identifier to the console — removed so
    // infrastructure identifiers are not leaked to the browser console.)
  }

  async function loadData() {
    if (!clusterId.value) return;
    await Promise.all([
      store.fetchClusterById(clusterId.value),
      store.fetchTopology(clusterId.value),
      store.fetchMetrics(clusterId.value),
    ]);
  }

  function onTabChange(tab: string) {
    if (tab === 'performance') {
      store.fetchPerformanceInsights(clusterId.value);
    } else if (tab === 'serverless') {
      store.fetchServerlessStatus(clusterId.value);
    } else if (tab === 'global') {
      store.fetchGlobalDatabase(clusterId.value);
    } else if (tab === 'events') {
      store.fetchEvents(clusterId.value);
    }
  }

  function syncTopology() {
    store.syncTopology(clusterId.value);
  }

  onMounted(loadData);

  watch(clusterId, (newId) => {
    if (newId) {
      store.selectCluster(null);
      loadData();
    }
  });

  onTimeRangeChange(() => {
    if (clusterId.value) {
      const { from, to } = store.getTimeRangeDates();
      store.fetchMetrics(clusterId.value, { from, to });
    }
  });

  return {
    clusterId,
    cluster,
    store,
    activeTab,
    goBack,
    handleInstanceClick,
    onTabChange,
    syncTopology,
    loadData,
  };
}

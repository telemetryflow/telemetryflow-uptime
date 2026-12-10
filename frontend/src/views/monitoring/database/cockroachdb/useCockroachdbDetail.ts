/**
 * useCockroachdbDetail — Composable owning ALL state/data logic for the
 * CockroachDB InstanceDetailView page.
 *
 * Responsibilities:
 *  - Instance selection from the singleton Pinia store (with list fallback)
 *  - Stat panel value map (qps / connections / ranges / storageUtilization)
 *  - Navigation handler (back to instance list)
 *  - Route-driven lifecycle (onMounted + watch on instanceId)
 *
 * Pure render helpers (statusColor) are exported at module level so
 * self-contained section components can import them directly. The
 * orchestrator wires the composable to TfoVerticalTabs + section components.
 */
import { computed, onMounted, watch, type ComputedRef, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { useDbCockroachdbStore } from '@/store/db-monitoring-cockroachdb';
import type { CockroachdbInstance } from '@/types/db-monitoring-cockroachdb';

/** Tag type accepted by Naive UI's NTag (used by status badges). */
export type StatusTagType = 'success' | 'warning' | 'error' | 'default';

/** Map an instance status string to a Naive tag type for the status badge. */
export function statusColor(s: string): StatusTagType {
  if (s === 'healthy') return 'success';
  if (s === 'degraded') return 'warning';
  if (s === 'unreachable') return 'error';
  return 'default';
}

/** Shape of the per-instance stat panel value map (qps / connections / ...). */
export interface CockroachdbStatValueMap {
  qps: ComputedRef<string | number>;
  connections: ComputedRef<string | number>;
  ranges: ComputedRef<string | number>;
  storageUtilization: ComputedRef<string | number>;
}

export interface UseCockroachdbDetailOptions {
  instanceId: ComputedRef<string> | Ref<string>;
}

export function useCockroachdbDetail(options: UseCockroachdbDetailOptions) {
  const { instanceId } = options;

  const router = useRouter();
  const store = useDbCockroachdbStore();

  const instance = computed<CockroachdbInstance | null>(
    () => store.selectedInstance,
  );

  // Stat values — placeholders until per-instance metrics are wired in.
  // The original view rendered '--' for every panel; we preserve that behavior.
  const statValueMap: CockroachdbStatValueMap = {
    qps: computed(() => '--'),
    connections: computed(() => '--'),
    ranges: computed(() => '--'),
    storageUtilization: computed(() => '--'),
  };

  function goBack() {
    router.push('/db-monitoring/cockroachdb/instances');
  }

  /** Locate the instance in the store list and mark it selected. */
  function selectFromList(id: string): boolean {
    const found = store.instances.find((i) => i.id === id);
    if (found) {
      store.selectInstance(found);
      return true;
    }
    return false;
  }

  onMounted(async () => {
    if (selectFromList(instanceId.value)) return;
    // Not in the cached list — refresh instances, then try again.
    await store.fetchInstances();
    selectFromList(instanceId.value);
  });

  watch(instanceId, (newId) => {
    if (newId) selectFromList(newId);
  });

  return {
    store,
    instance,
    instanceId,
    statusColor,
    statValueMap,
    goBack,
  };
}

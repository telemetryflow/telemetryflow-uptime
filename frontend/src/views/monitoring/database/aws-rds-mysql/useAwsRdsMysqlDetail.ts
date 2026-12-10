/**
 * useAwsRdsMysqlDetail — Composable owning ALL state/data logic for the
 * AWS RDS MySQL InstanceDetailView page.
 *
 * Responsibilities:
 *  - Instance selection from the singleton Pinia store (with list fallback)
 *  - Route-driven lifecycle (onMounted resolves the instance id from route)
 *  - Global time-range callback wiring (re-selects instance on range change)
 *  - Status color helper exported at module scope for section components
 *
 * Each tab component self-loads its own data on mount, so tab activation
 * through TfoVerticalTabs preserves the original lazy-load behavior.
 */
import { computed, onMounted, type ComputedRef } from 'vue';
import { useRoute } from 'vue-router';
import { useDbAwsRdsMysqlStore } from '@/store/db-monitoring-aws-rds-mysql';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import type { AwsRdsMysqlInstance } from '@/types/db-monitoring-aws-rds-mysql';

/** Tag type accepted by Naive UI's NTag (used by status badges). */
export type StatusTagType = 'success' | 'warning' | 'error' | 'default';

/** Map an instance status string to a Naive tag type for the status badge. */
export function statusTagType(status: string): StatusTagType {
  if (status === 'available') return 'success';
  if (['modifying', 'backing-up', 'upgrading', 'restoring'].includes(status)) return 'warning';
  if (status === 'failed') return 'error';
  return 'default';
}

export function useAwsRdsMysqlDetail() {
  const route = useRoute();
  const store = useDbAwsRdsMysqlStore();
  const { onTimeRangeChange } = useDbGlobalTimeRange();

  const instanceId = computed<string>(() => route.params.id as string);
  const instance = computed<AwsRdsMysqlInstance | null>(() => store.selectedInstance);

  onMounted(async () => {
    const inst = store.instances.find((i) => i.id === instanceId.value);
    if (inst) {
      await store.selectInstance(inst);
    } else {
      // Not in the cached list — refresh instances, then try again.
      try {
        await store.loadInstances();
        const found = store.instances.find((i) => i.id === instanceId.value);
        if (found) await store.selectInstance(found);
      } catch {
        // ignore — instance list fetch failure is non-critical
      }
    }
  });

  onTimeRangeChange(() => {
    if (instance.value) store.selectInstance(instance.value);
  });

  return {
    store,
    instance,
    instanceId,
    statusTagType,
  };
}

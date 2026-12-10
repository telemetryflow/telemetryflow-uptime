/**
 * useMysqlDetail — Composable owning ALL state/data logic for the MySQL
 * instance-detail.vue page.
 *
 * Responsibilities:
 *  - Instance loading from the singleton Pinia store (route-driven)
 *  - Flavor detection (Percona / MariaDB)
 *  - Status -> badge variant mapping
 *  - Refresh-key bumping on global time-range changes
 *  - Lifecycle wiring (onMounted load) + back navigation
 *
 * Pure render helpers (statusVariant) are exported at module level so
 * self-contained section components can import them directly. The
 * orchestrator (instance-detail.vue) wires this composable to
 * InstanceDetailHeader + TfoVerticalTabs + section components.
 */
import { ref, computed, onMounted, type ComputedRef, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { useDbMysqlStore } from '@/store/db-monitoring-mysql';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import type { DatabaseInstance } from '@/types/db-monitoring-mysql';

/** TfoBadge variant for a given instance status string. */
export type StatusVariant = 'success' | 'warning' | 'error' | 'default';

/** Map an instance status string to a TfoBadge variant. */
export function statusVariant(status: string): StatusVariant {
  if (status === 'online') return 'success';
  if (status === 'degraded') return 'warning';
  if (status === 'offline') return 'error';
  return 'default';
}

export interface UseMysqlDetailOptions {
  instanceId: ComputedRef<string> | Ref<string>;
}

export function useMysqlDetail(options: UseMysqlDetailOptions) {
  const { instanceId } = options;

  const router = useRouter();
  const store = useDbMysqlStore();
  const { onTimeRangeChange } = useDbGlobalTimeRange();

  const instance = computed<DatabaseInstance | null>(() => store.selectedInstance);
  const refreshKey = ref(0);

  const isPercona = computed(
    () => instance.value?.flavor === 'percona' || instance.value?.type === 'percona',
  );

  const isMariaDB = computed(
    () => instance.value?.flavor === 'mariadb' || instance.value?.type === 'mariadb',
  );

  const statusType = computed<StatusVariant>(() =>
    instance.value ? statusVariant(instance.value.status) : 'default',
  );

  /** Bump the refresh key so child sections re-fetch their data. */
  function refresh() {
    refreshKey.value++;
  }

  /** Navigate back to the MySQL instances list. */
  function goBack() {
    router.push({ name: 'DbMysqlInstances' });
  }

  onMounted(async () => {
    await store.loadInstance(instanceId.value);
  });

  onTimeRangeChange(() => {
    refresh();
  });

  return {
    store,
    instance,
    instanceId,
    refreshKey,
    isPercona,
    isMariaDB,
    statusType,
    refresh,
    goBack,
  };
}

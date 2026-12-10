/**
 * useClickhouseDetail — Composable owning ALL state/data logic for the
 * ClickHouse InstanceDetailView page.
 *
 * Responsibilities:
 *  - Instance selection from the singleton Pinia store (fetchInstanceById)
 *  - Delete handler (confirmation dialog + store call + redirect)
 *  - Sub-view navigation helper (queries / tables / replication / storage)
 *  - Dictionary fetch trigger (lazy, used by the Dictionaries tab)
 *  - Route-driven lifecycle (onMounted + watch on instanceId)
 *
 * Pure render helpers (statusColor) are exported at module level so
 * self-contained section components can import them directly. The
 * orchestrator wires the composable to TfoVerticalTabs + section
 * components.
 */
import { computed, onMounted, watch, type ComputedRef, type Ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useDialog } from 'naive-ui';
import { useDbClickhouseStore } from '@/store/db-monitoring-clickhouse';
import type { ClickHouseInstance } from '@/types/db-monitoring-clickhouse';

/** Tag type accepted by Naive UI's NTag (used by status badges). */
export type StatusTagType = 'success' | 'warning' | 'error' | 'default';

/** Map an instance status string to a Naive tag type for the status badge. */
export function statusColor(s: string): StatusTagType {
  if (s === 'healthy') return 'success';
  if (s === 'degraded') return 'warning';
  if (s === 'unreachable') return 'error';
  return 'default';
}

export interface UseClickhouseDetailOptions {
  instanceId: ComputedRef<string> | Ref<string>;
}

export function useClickhouseDetail(options?: UseClickhouseDetailOptions) {
  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const dialog = useDialog();
  const store = useDbClickhouseStore();

  const instanceId =
    options?.instanceId ??
    computed(() => route.params.id as string);

  const instance = computed<ClickHouseInstance | null>(
    () => store.selectedInstance,
  );

  /** Navigate back to the ClickHouse instance list. */
  function goBack() {
    router.push('/db-monitoring/clickhouse/instances');
  }

  /** Navigate to a per-instance sub-view (queries / tables / ...). */
  function goToSubView(sub: string) {
    router.push(
      `/db-monitoring/clickhouse/instances/${instanceId.value}/${sub}`,
    );
  }

  /** Lazy-load dictionaries for the Dictionaries tab. */
  function loadDictionaries() {
    void store.fetchDictionaries(instanceId.value);
  }

  /** Confirmation dialog → store.deleteInstance → redirect to list. */
  function deleteInstance() {
    dialog.warning({
      title: t('monitoring.database.clickhouse.instances.deleteTitle'),
      content: t('monitoring.database.clickhouse.detail.deleteContent'),
      positiveText: t('monitoring.database.shared.delete'),
      onPositiveClick: async () => {
        await store.deleteInstance(instanceId.value);
        router.push('/db-monitoring/clickhouse/instances');
      },
    });
  }

  onMounted(async () => {
    await store.fetchInstanceById(instanceId.value);
  });

  watch(instanceId, (newId) => {
    if (newId) void store.fetchInstanceById(newId);
  });

  return {
    route,
    router,
    store,
    instanceId,
    instance,
    statusColor,
    goBack,
    goToSubView,
    loadDictionaries,
    deleteInstance,
  };
}

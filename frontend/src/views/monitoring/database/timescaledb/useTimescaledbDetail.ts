/**
 * useTimescaledbDetail — Composable owning ALL state/data logic for the
 * TimescaleDB TimescaledbInstanceDetailView page.
 *
 * Responsibilities:
 *  - Instance + all section data fetched eagerly on mount (hypertables,
 *    continuous aggregates, compression stats, retention, jobs)
 *  - Column definitions with render helpers (status / size formatting)
 *  - Navigation handler (back to instance list)
 *  - Route-driven lifecycle (onMounted + watch on instanceId)
 *
 * The statusColor helper is exported at module level so the header
 * component can map instance.status → NTag type without re-deriving it.
 */
import { computed, onMounted, watch, h, type ComputedRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { NTag } from 'naive-ui';
import { useDbTimescaledbStore } from '@/store/db-monitoring-timescaledb';
import { formatDateTime } from '@/utils/format';
import type { TimescaledbInstance } from '@/types/db-monitoring-timescaledb';

type TagType = 'success' | 'warning' | 'error' | 'default' | 'info' | 'primary';
export type StatusTagType = TagType;

/** Map an instance status string to a Naive tag type for the status badge. */
export function statusColor(s: string): TagType {
  if (s === 'healthy') return 'success';
  if (s === 'warning') return 'warning';
  if (s === 'critical' || s === 'offline') return 'error';
  return 'default';
}

export interface UseTimescaledbDetailOptions {
  instanceId: ComputedRef<string>;
}

export function useTimescaledbDetail(options: UseTimescaledbDetailOptions) {
  const { instanceId } = options;

  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const store = useDbTimescaledbStore();

  const instance = computed<TimescaledbInstance | null>(() => store.selectedInstance);

  const hypertableColumns = computed(() => [
    { title: t('monitoring.database.shared.colSchema'), key: 'hypertableSchema', width: 100 },
    { title: t('monitoring.database.shared.colName'), key: 'hypertableName', minWidth: 200 },
    { title: t('monitoring.database.timescaledb.col.chunks'), key: 'numChunks', width: 110 },
    { title: t('monitoring.database.timescaledb.col.uncompressed'), key: 'uncompressedChunkCount', width: 120 },
    { title: t('monitoring.database.timescaledb.col.compressed'), key: 'compressedChunkCount', width: 110 },
    { title: t('monitoring.database.timescaledb.col.totalSize'), key: 'totalSizeBytes', width: 120, render: (row: any) => store.formatBytes(row.totalSizeBytes ?? 0) },
    { title: t('monitoring.database.timescaledb.col.compressionRatio'), key: 'compressionRatio', width: 130, render: (row: any) => row.compressionRatio?.toFixed(2) ?? '-' },
    { title: t('monitoring.database.timescaledb.col.compressionEnabled'), key: 'isCompressionEnabled', width: 150, render: (row: any) => h(NTag, { type: (row.isCompressionEnabled ? 'success' : 'default') as TagType, size: 'small' }, { default: () => row.isCompressionEnabled ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no') }) },
    { title: t('monitoring.database.timescaledb.col.chunkInterval'), key: 'chunkInterval', width: 130 },
  ]);

  const caggColumns = computed(() => [
    { title: t('monitoring.database.shared.colSchema'), key: 'caggSchema', width: 100 },
    { title: t('monitoring.database.shared.colName'), key: 'caggName', minWidth: 220 },
    { title: t('monitoring.database.timescaledb.col.materialized'), key: 'materialized', width: 120, render: (row: any) => row.materialized ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no') },
  ]);

  const compressionColumns = computed(() => [
    { title: t('monitoring.database.timescaledb.col.metric'), key: 'metricName', minWidth: 220 },
    {
      title: t('monitoring.database.timescaledb.col.value'),
      key: 'metricValue',
      width: 150,
      render: (row: any) => {
        if (row.metricName?.includes('bytes')) return store.formatBytes(row.metricValue);
        return typeof row.metricValue === 'number' ? row.metricValue.toFixed(2) : row.metricValue;
      },
    },
  ]);

  const retentionColumns = computed(() => [
    { title: t('monitoring.database.timescaledb.col.policy'), key: 'metricName', minWidth: 220 },
    { title: t('monitoring.database.timescaledb.col.valueDays'), key: 'metricValue', width: 150 },
  ]);

  const jobColumns = computed(() => [
    { title: t('monitoring.database.timescaledb.col.jobName'), key: 'applicationName', minWidth: 220 },
    { title: t('monitoring.database.shared.colStatus'), key: 'lastRunStatus', width: 120, render: (row: any) => h(NTag, { type: (row.lastRunStatus === 'successful' ? 'success' : row.lastRunStatus === 'failed' ? 'error' : 'warning') as TagType, size: 'small' }, { default: () => row.lastRunStatus ?? '-' }) },
    { title: t('monitoring.database.timescaledb.col.schedule'), key: 'scheduleInterval', width: 130 },
    { title: t('monitoring.database.timescaledb.col.totalRuns'), key: 'totalRuns', width: 110 },
    { title: t('monitoring.database.timescaledb.col.totalFailures'), key: 'totalFailures', width: 120 },
  ]);

  async function loadInstanceDetail(id: string) {
    await store.fetchInstanceDetail(id);
    await Promise.all([
      store.fetchHypertables(id),
      store.fetchContinuousAggregates(id),
      store.fetchCompressionStats(id),
      store.fetchRetentionPolicies(id),
      store.fetchJobs(id),
    ]);
  }

  function goBack() {
    router.push('/db-monitoring/timescaledb/instances');
  }

  onMounted(async () => {
    const id = (route.params.id as string) || instanceId.value;
    if (id) await loadInstanceDetail(id);
  });

  watch(
    () => route.params.id,
    async (newId) => {
      if (newId && typeof newId === 'string') await loadInstanceDetail(newId);
    },
  );

  return {
    store,
    instance,
    instanceId,
    hypertableColumns,
    caggColumns,
    compressionColumns,
    retentionColumns,
    jobColumns,
    goBack,
  };
}

/** Re-export so tab components can format timestamps consistently. */
export { formatDateTime };

/**
 * useMongodbCommunityDetail — Composable owning ALL state/data logic
 * for the MongoDB Community InstanceDetailView page.
 *
 * Responsibilities:
 *  - Instance + metrics fetch on mount (instance detail + the
 *    connections/opcounters/memory metric bundle)
 *  - Global time-range change handler (refetch metrics)
 *  - Lazy per-tab data loaders (slowQueries / collections / wiredTiger)
 *    invoked when the corresponding tab is first activated
 *  - Slow-query + collection column definitions (preserved verbatim
 *    from the original view so TfoDataTable rendering is unchanged)
 *  - Navigation handler (back to instance list)
 *
 * The orchestrator wires this composable to TfoVerticalTabs + tab
 * section components; the raw n-tabs/n-card/n-grid/n-statistic blocks
 * from the original view were migrated to platform components.
 */
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useDbMongodbCommunityStore } from '@/store/db-monitoring-mongodb-community';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import { timeCell } from '@/platform';

/** Tag type accepted by status badges. */
export type StatusTagType = 'success' | 'warning' | 'error';

const METRIC_NAMES =
  'db.mongodb.connections.current,db.mongodb.opcounters.query,db.mongodb.memory.resident';

/** Map an instance status string to a tag type for the status badge. */
export function statusColor(s?: string): StatusTagType {
  if (s === 'healthy') return 'success';
  if (s === 'warning') return 'warning';
  return 'error';
}

export function useMongodbCommunityDetail(id: string) {
  const router = useRouter();
  const { t } = useI18n();
  const store = useDbMongodbCommunityStore();
  const { onTimeRangeChange, timeRange, step } = useDbGlobalTimeRange();

  const instance = computed(() => store.selectedInstance);
  const statusType = computed<StatusTagType>(() =>
    statusColor(instance.value?.status),
  );

  const slowQueryColumns = computed<any[]>(() => [
    {
      title: t('monitoring.database.mongodbCommunity.colTime'),
      subtitle: t('monitoring.database.mongodbCommunity.colSub.timestamp'),
      key: 'timestamp',
      width: 180,
      render: (r: any) => timeCell(r.timestamp),
    },
    { title: t('monitoring.database.mongodbCommunity.colDatabase'), subtitle: t('monitoring.database.mongodbCommunity.colSub.database'), key: 'database', width: 120 },
    { title: t('monitoring.database.mongodbCommunity.colCollection'), subtitle: t('monitoring.database.mongodbCommunity.colSub.collection'), key: 'collection', width: 130 },
    { title: t('monitoring.database.mongodbCommunity.colOperation'), subtitle: t('monitoring.database.mongodbCommunity.colSub.operation'), key: 'operation', width: 120 },
    { title: t('monitoring.database.mongodbCommunity.colFingerprint'), subtitle: t('monitoring.database.mongodbCommunity.colSub.fingerprint'), key: 'fingerprint', minWidth: 220, ellipsis: { tooltip: true } },
    { title: t('monitoring.database.mongodbCommunity.colDurationMs'), subtitle: t('monitoring.database.mongodbCommunity.colSub.millis'), key: 'millis', width: 130, align: 'right' as const },
    { title: t('monitoring.database.mongodbCommunity.colDocsExamined'), subtitle: t('monitoring.database.mongodbCommunity.colSub.docsExamined'), key: 'docsExamined', width: 130, align: 'right' as const },
    { title: t('monitoring.database.mongodbCommunity.colDocsReturned'), subtitle: t('monitoring.database.mongodbCommunity.colSub.docsReturned'), key: 'docsReturned', width: 130, align: 'right' as const },
  ]);

  const collectionColumns = computed<any[]>(() => [
    { title: t('monitoring.database.mongodbCommunity.colDatabase'), subtitle: t('monitoring.database.mongodbCommunity.colSub.database'), key: 'database', minWidth: 220 },
    { title: t('monitoring.database.mongodbCommunity.colCollection'), subtitle: t('monitoring.database.mongodbCommunity.colSub.collection'), key: 'collection', width: 150 },
    { title: t('monitoring.database.mongodbCommunity.colDocuments'), subtitle: t('monitoring.database.mongodbCommunity.colSub.documentCount'), key: 'documentCount', width: 120, align: 'right' as const },
    {
      title: t('monitoring.database.mongodbCommunity.colDataSize'),
      subtitle: t('monitoring.database.mongodbCommunity.colSub.dataSize'),
      key: 'dataSize',
      width: 120,
      align: 'right' as const,
      render: (r: any) => (r.dataSize / 1024 / 1024).toFixed(1) + ' MB',
    },
    {
      title: t('monitoring.database.mongodbCommunity.colIndexSize'),
      subtitle: t('monitoring.database.mongodbCommunity.colSub.indexSize'),
      key: 'indexSize',
      width: 120,
      align: 'right' as const,
      render: (r: any) => (r.indexSize / 1024 / 1024).toFixed(1) + ' MB',
    },
    { title: t('monitoring.database.mongodbCommunity.colIndexes'), subtitle: t('monitoring.database.mongodbCommunity.colSub.indexCount'), key: 'indexCount', width: 110, align: 'center' as const },
  ]);

  function goBack() {
    router.push({ name: 'DbMongodbCommunityInstances' });
  }

  onMounted(async () => {
    await Promise.all([
      store.fetchInstance(id),
      store.fetchMetrics(id, {
        metricNames: METRIC_NAMES,
        from: new Date(Date.now() - 3600000).toISOString(),
        to: new Date().toISOString(),
      }),
    ]);
  });

  onTimeRangeChange(() => {
    store.fetchMetrics(id, {
      metricNames: METRIC_NAMES,
      from: timeRange.value.from,
      to: timeRange.value.to,
      step: step.value,
    });
  });

  async function loadSlowQueries() {
    await store.fetchSlowQueries(id, {
      from: new Date(Date.now() - 3600000).toISOString(),
      to: new Date().toISOString(),
    });
  }

  async function loadCollections() {
    await store.fetchCollections(id);
  }

  async function loadWiredTiger() {
    await store.fetchWiredTiger(id);
  }

  /** Dispatch the per-tab lazy loader when a tab is activated. */
  function onTabActivate(tab: string) {
    if (tab === 'queries') loadSlowQueries();
    if (tab === 'collections') loadCollections();
    if (tab === 'wiredtiger') loadWiredTiger();
  }

  return {
    store,
    instance,
    statusType,
    slowQueryColumns,
    collectionColumns,
    goBack,
    onTabActivate,
  };
}

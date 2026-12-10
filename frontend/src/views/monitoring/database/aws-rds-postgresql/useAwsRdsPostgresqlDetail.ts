/**
 * useAwsRdsPostgresqlDetail — Composable owning ALL state/data logic for the
 * AWS RDS PostgreSQL InstanceDetailView page.
 *
 * Responsibilities:
 *  - Instance selection from the singleton Pinia store (with API fallback)
 *  - Route-driven lifecycle (onMounted + watch on instanceId)
 *  - Global time-range callback wiring
 *  - AI Analysis state machine (loading / result / error / visible)
 *  - Navigation handler (back to instance list)
 *  - Status / severity / impact tag-type mappers (kept on the VM surface
 *    for backward-compat with the existing component test suite)
 *
 * Each tab component self-loads its own data on mount, so tab activation
 * through TfoVerticalTabs preserves the original lazy-load behavior.
 * onTabChange remains exposed so callers/tests can trigger the same loads
 * programmatically.
 */
import { ref, computed, onMounted, watch, type ComputedRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { useDbAwsRdsPostgresqlStore } from '@/store/db-monitoring-aws-rds-postgresql';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import type { AwsRdsPostgresqlInstance } from '@/types/db-monitoring-aws-rds-postgresql';

/** Tag type accepted by Naive UI's NTag (used by status badges). */
export type StatusTagType = 'success' | 'warning' | 'error' | 'default';

/** Map an instance status string to a Naive tag type for the status badge. */
export function statusTagType(status: string): StatusTagType {
  if (status === 'available') return 'success';
  if (['modifying', 'backing-up', 'upgrading', 'restoring'].includes(status)) return 'warning';
  if (status === 'failed') return 'error';
  return 'default';
}

/** Map an AI-analysis issue severity to a Naive tag type. */
export function severityTagType(severity: string): 'error' | 'warning' | 'info' {
  if (severity === 'critical') return 'error';
  if (severity === 'warning') return 'warning';
  return 'info';
}

/** Map an AI-analysis recommendation impact to a Naive tag type. */
export function impactTagType(impact: string): 'error' | 'warning' | 'info' {
  if (impact === 'high') return 'error';
  if (impact === 'medium') return 'warning';
  return 'info';
}

export interface UseAwsRdsPostgresqlDetailOptions {
  instanceId: ComputedRef<string>;
}

export function useAwsRdsPostgresqlDetail(options: UseAwsRdsPostgresqlDetailOptions) {
  const { instanceId } = options;

  const { t } = useI18n();
  const router = useRouter();
  const store = useDbAwsRdsPostgresqlStore();
  const { onTimeRangeChange } = useDbGlobalTimeRange();

  const instance = computed<AwsRdsPostgresqlInstance | null>(() => store.selectedInstance);
  const activeTab = ref('overview');

  // AI Analysis state
  const aiAnalysisLoading = ref(false);
  const aiAnalysisVisible = ref(false);
  const aiAnalysisResult = ref<any>(null);
  const aiAnalysisError = ref<string | null>(null);

  function analysisResultStatus(): 'success' | 'warning' | 'error' {
    if (!aiAnalysisResult.value?.issues?.length) return 'success';
    return aiAnalysisResult.value.issues.some((i: any) => i.severity === 'critical') ? 'error' : 'warning';
  }

  function goBack() {
    router.push('/db-monitoring/aws-rds-postgresql/instances');
  }

  function onTabChange(tab: string) {
    if (!instanceId.value) return;
    if (tab === 'queries') {
      store.loadQueries(instanceId.value);
    } else if (tab === 'slow-queries') {
      store.loadSlowQueries(instanceId.value);
    } else if (tab === 'performance-insights') {
      store.loadPerformanceInsights(instanceId.value);
    } else if (tab === 'events') {
      store.loadEvents(instanceId.value);
    } else if (tab === 'replication') {
      store.loadReplicas(instanceId.value);
    }
  }

  async function runAiAnalysis() {
    if (!instanceId.value) return;
    aiAnalysisLoading.value = true;
    aiAnalysisError.value = null;
    aiAnalysisResult.value = null;
    aiAnalysisVisible.value = true;

    try {
      const api = (await import('@/api/db-monitoring-aws-rds-postgresql')).dbMonitoringAwsRdsPostgresqlApi;
      const result = await api.runAiAnalysis(instanceId.value);
      aiAnalysisResult.value = result;
    } catch (err: any) {
      aiAnalysisError.value = err?.message ?? t('monitoring.database.awsRdsPostgresql.aiAnalysisFailed');
    } finally {
      aiAnalysisLoading.value = false;
    }
  }

  async function loadData() {
    if (!instanceId.value) return;
    await store.selectInstance(
      store.instances.find((i) => i.id === instanceId.value) ?? null,
    );
    if (!store.selectedInstance) {
      const inst = await (await import('@/api/db-monitoring-aws-rds-postgresql')).dbMonitoringAwsRdsPostgresqlApi.getInstance(instanceId.value);
      store.selectedInstance = inst;
    }
  }

  onMounted(loadData);

  watch(instanceId, (newId) => {
    if (newId) {
      store.selectedInstance = null;
      loadData();
    }
  });

  onTimeRangeChange(() => {
    if (instanceId.value) {
      store.loadMetrics(instanceId.value);
      store.loadQueries(instanceId.value);
    }
  });

  /** Tab rail configuration consumed by TfoVerticalTabs in the orchestrator. */
  const tabs = computed(() => [
    { key: 'overview', label: t('monitoring.database.shared.tabs.overview'), icon: 'carbon:dashboard' },
    { key: 'queries', label: t('monitoring.database.shared.tabs.queries'), icon: 'carbon:query' },
    { key: 'slow-queries', label: t('monitoring.database.shared.tabs.slowQueries'), icon: 'carbon:time' },
    { key: 'performance-insights', label: t('monitoring.database.shared.tabs.performanceInsights'), icon: 'carbon:analytics' },
    { key: 'os-metrics', label: t('monitoring.database.shared.tabs.osMetrics'), icon: 'carbon:chart-line' },
    { key: 'events', label: t('monitoring.database.shared.tabs.events'), icon: 'carbon:event-schedule' },
    { key: 'configuration', label: t('monitoring.database.shared.tabs.configuration'), icon: 'carbon:settings' },
    { key: 'replication', label: t('monitoring.database.shared.tabs.replication'), icon: 'carbon:replicate' },
  ]);

  return {
    store,
    instance,
    instanceId,
    activeTab,
    tabs,
    statusTagType,
    severityTagType,
    impactTagType,
    analysisResultStatus,
    goBack,
    onTabChange,
    runAiAnalysis,
    loadData,
    aiAnalysisLoading,
    aiAnalysisVisible,
    aiAnalysisResult,
    aiAnalysisError,
  };
}

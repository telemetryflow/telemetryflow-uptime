<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { NSpin, NTag } from 'naive-ui';
import { useDbPerconaStore } from '@/store/db-monitoring-percona';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import { TfoStatCard, TfoIcon, TfoPageHeader, TfoHealthDonut, TfoSectionCard } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue';
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import { h } from 'vue';
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue';
import DbMetricsRenderer from '@/components/db-monitoring/DbMetricsRenderer.vue';
import { DbEmptyState, QANCheckDrawer } from '@/components/db-monitoring';

const { t } = useI18n();
const router = useRouter();
const store = useDbPerconaStore();
const { onTimeRangeChange } = useDbGlobalTimeRange();
const inventoryStore = useDbInventoryStore();
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

const firstInstanceId = computed(() =>
  store.instances[0]?.id || '',
);

const healthSegments = computed(() => {
  const list = store.instances;
  return [
    { label: t('monitoring.database.shared.status.healthy'), value: list.filter((i: any) => i.status === 'healthy').length, color: '#18a058' },
    { label: t('monitoring.database.shared.status.warning'), value: list.filter((i: any) => i.status === 'warning').length, color: '#f0a020' },
    { label: t('monitoring.database.shared.status.critical'), value: list.filter((i: any) => i.status === 'critical').length, color: '#d03050' },
  ];
});

const ENV_COLORS = ['#2080f0', '#18a058', '#f0a020', '#d03050', '#8a2be2', '#0891b2', '#e11d48'];

// Second Fleet-Health widget: distribution of instances by environment
// (falls back to provider grouping when environment is not set).
const envSegments = computed(() => {
  const list = store.instances;
  const useEnv = list.some((i: any) => i.environment);
  const field = useEnv ? 'environment' : 'provider';
  const counts = new Map<string, number>();
  for (const inst of list) {
    const key = String((inst as any)[field] || '—');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([label, value], idx) => ({
    label,
    value,
    color: ENV_COLORS[idx % ENV_COLORS.length],
  }));
});

const collapsedMetrics = ref(false);

const totalInstances = computed(() => store.instances?.length ?? 0);
const healthyCount = computed(() => store.instances?.filter((i: any) => i.status === 'healthy').length ?? 0);

const STAT_PANEL_IDS = ['DBM22001', 'DBM22002', 'DBM22003', 'DBM22004', 'DBM22005', 'DBM22006'];
const statValueMap: StatPanelValueMap = {
  DBM22001: computed(() => store.queryResponseTimeMetrics?.p95?.toFixed(1) ?? '--'),
  DBM22002: computed(() => store.pxcClusterMetrics?.clusterHealth?.toFixed(2) ?? '--'),
  DBM22003: computed(() => store.threadPoolMetrics?.utilization?.toFixed(2) ?? '--'),
  DBM22004: computed(() => store.xtraBackupMetrics?.changedPages?.toLocaleString() ?? '--'),
  DBM22005: computed(() => store.auditMetrics?.eventsWritten?.toLocaleString() ?? '--'),
  DBM22006: computed(() => store.pxcClusterMetrics?.flowControlImpact?.toFixed(2) ?? '--'),
};
const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

const instanceColumns = computed(() => [
  {
    title: t('monitoring.database.shared.name'),
    subtitle: t('monitoring.database.shared.col.nameSub'),
    key: 'name',
    minWidth: 220,
    sorter: (a: any, b: any) => a.name.localeCompare(b.name),
    render: (row: any) =>
      h('span', {
        style: 'color: var(--n-primary-color); cursor: pointer;',
        onClick: () => router.push({ name: 'DbInventoryDetail', params: { id: row.id } }),
      }, row.name),
  },
  { title: t('monitoring.database.shared.host'), subtitle: t('monitoring.database.shared.col.hostSub'), key: 'host', width: 200, render: (row: any) => `${row.host}:${row.port}` },
  {
    title: t('monitoring.database.shared.status'),
    subtitle: t('monitoring.database.shared.col.statusSub'),
    key: 'status',
    width: 120,
    render: (row: any) => {
      const typeMap: Record<string, 'success' | 'warning' | 'error' | 'default'> = {
        healthy: 'success', warning: 'warning', critical: 'error', unknown: 'default',
      };
      return h(NTag, { type: typeMap[row.status] ?? 'default', size: 'small' }, () => row.status);
    },
  },
  {
    title: t('monitoring.database.shared.actions'),
    subtitle: t('monitoring.database.shared.col.actionsSub'),
    key: 'actions',
    width: 110,
    render: (row: any) => h(TfoTableActions, {
      actions: [
        { key: 'qan', icon: 'carbon:analytics', label: 'QAN', variant: 'primary' },
        { key: 'detail', icon: 'carbon:magnify', label: t('monitoring.database.shared.detail') },
      ],
      onAction: (key: string) => {
        switch (key) {
          case 'qan':
            qanDrawerInstance.value = row;
            qanDrawerShow.value = true;
            break;
          case 'detail':
            router.push({ name: 'DbInventoryDetail', params: { id: row.id } });
            break;
        }
      },
    }),
  },
]);

onMounted(async () => {
  await store.fetchInstances();
  if (store.instances.length > 0) {
    store.fetchOverviewStats();
  }
});

onTimeRangeChange(() => {
  if (store.instances.length === 0) return;
  store.fetchOverviewStats();
});
</script>

<template>
  <div class="page">
    <div
      v-if="store.loading"
      class="text-center py-16"
    >
      <NSpin size="large" />
      <p class="text-sm text-gray-400 mt-4">
        {{ t('monitoring.database.percona.overview.loadingInstances') }}
      </p>
    </div>
    <DbEmptyState
      v-else-if="store.instances.length === 0"
      icon="carbon:data-base"
      :title="t('monitoring.database.percona.overview.emptyTitle')"
      :subtitle="t('monitoring.database.shared.emptySubtitle')"
      :action-label="t('monitoring.database.shared.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <template v-else>
      <TfoPageHeader
        :title="t('monitoring.database.percona.overview.title')"
        icon="data-base"
        :subtitle="t('monitoring.database.percona.overview.subtitle')"
      />

      <div class="grid grid--stats">
        <TfoStatCard
          v-for="panel in panels"
          :key="panel.title"
          :label="panel.title"
          :value="panel.value ?? '--'"
          :icon="panel.icon ?? 'carbon:data-base'"
          :accent="(panel.color as any) ?? 'primary'"
          :unit="panel.unit"
        />
        <TfoStatCard
          :label="t('monitoring.database.shared.totalInstances')"
          :value="String(totalInstances)"
          icon="carbon:data-base"
          accent="primary"
        />
        <TfoStatCard
          :label="t('monitoring.database.shared.status.healthy')"
          :value="String(healthyCount)"
          icon="carbon:checkmark-outline"
          accent="success"
        />
      </div>

      <DbInstanceFilter engine-type="percona" />

      <TfoDataTable
        exportable
        :export-filename="'percona-overview'"
        :title="t('monitoring.database.shared.instances')"
        icon="carbon:data-base"
        :columns="instanceColumns"
        :data="store.instances"
        :row-key="(row: any) => row.id"
        :scroll-x="650"
        show-count
        :count-label="t('monitoring.database.shared.instancesLower')"
      />

      <TfoSectionCard
        :title="t('monitoring.database.shared.fleetHealth')"
        icon="carbon:health-cross"
      >
        <div class="grid grid--2">
          <TfoHealthDonut
            :title="t('monitoring.database.shared.fleetHealth')"
            icon="carbon:health-cross"
            :segments="healthSegments"
            :loading="store.loading"
            :total-label="t('monitoring.database.shared.instances')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.shared.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="store.loading"
            :total-label="t('monitoring.database.shared.instances')"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        v-if="firstInstanceId"
        :title="t('monitoring.database.shared.performanceMetrics')"
        icon="carbon:chart-line-data"
        v-model:collapsed="collapsedMetrics"
      >
        <template #actions>
          <span class="section-badge badge-success"><span class="badge-number">56</span> {{ t('monitoring.database.shared.chartsLower') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          db-type="percona"
        />
      </TfoSectionCard>
    </template>

    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/percona/PerconaOverviewView.scss"></style>

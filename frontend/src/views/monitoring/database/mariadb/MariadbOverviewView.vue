<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { NSpin } from 'naive-ui';
import { useDbMariadbStore } from '@/store/db-monitoring-mariadb';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import { TfoStatCard, TfoIcon, TfoPageHeader, TfoCard, TfoBadge, TfoHealthDonut, TfoSectionCard } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue';
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import { h } from 'vue';

const { t } = useI18n();
const router = useRouter();
const store = useDbMariadbStore();
const { onTimeRangeChange } = useDbGlobalTimeRange();
const inventoryStore = useDbInventoryStore();
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

const STAT_PANEL_IDS = ['DBM21001', 'DBM21002', 'DBM21003', 'DBM21004', 'DBM21005', 'DBM21006'];
const statValueMap: StatPanelValueMap = {
  DBM21001: computed(() => store.queryCacheMetrics?.hitRatio?.toFixed(2) ?? '--'),
  DBM21002: computed(() => store.ariaMetrics?.pagecacheHitRatio?.toFixed(2) ?? '--'),
  DBM21003: computed(() => store.threadPoolMetrics?.utilization?.toFixed(2) ?? '--'),
  DBM21004: computed(() => {
    const cs = store.columnStoreMetrics;
    if (!cs || !cs.extentTotal) return '--';
    return ((cs.extentUsed / cs.extentTotal) * 100).toFixed(1);
  }),
  DBM21005: computed(() => store.spiderMetrics?.connPoolUtilization?.toFixed(2) ?? '--'),
  DBM21006: computed(() => store.queryCacheMetrics?.fragmentation?.toFixed(2) ?? '--'),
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
    title: t('monitoring.database.shared.statusLabel'),
    subtitle: t('monitoring.database.shared.col.statusSub'),
    key: 'status',
    width: 120,
    render: (row: any) => {
      const typeMap: Record<string, 'success' | 'warning' | 'error' | 'default'> = {
        healthy: 'success', warning: 'warning', critical: 'error', unknown: 'default',
      };
      return h(TfoBadge, { variant: typeMap[row.status] ?? 'default' }, () => row.status);
    },
  },
  {
    title: t('monitoring.database.shared.actions'),
    subtitle: t('monitoring.database.shared.col.actionsSub'),
    key: 'actions',
    width: 110,
    render: (row: any) => h(TfoTableActions, {
      actions: [
        { key: 'qan', icon: 'carbon:analytics', label: t('monitoring.database.shared.qan'), variant: 'primary' },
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

import QueryCacheSection from '@/views/monitoring/database/mysql/components/QueryCacheSection.vue';
import AriaEngineSection from '@/views/monitoring/database/mysql/components/AriaEngineSection.vue';
import ThreadPoolSection from '@/views/monitoring/database/mysql/components/ThreadPoolSection.vue';
import MultiSourceReplicationSection from '@/views/monitoring/database/mysql/components/MultiSourceReplicationSection.vue';
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue';
import DbMetricsRenderer from '@/components/db-monitoring/DbMetricsRenderer.vue';
import { DbEmptyState, QANCheckDrawer } from '@/components/db-monitoring';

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

const totalInstances = computed(() => store.instances?.length ?? 0);
const healthyCount = computed(() => store.instances?.filter((i: any) => i.status === 'healthy').length ?? 0);

const collapsedMetrics = ref(false);

onMounted(async () => {
  await store.fetchInstances();
  if (store.instances.length > 0) {
    const iid = store.instances[0].id;
    store.fetchOverviewStats();
    store.fetchQueryCacheMetrics(iid);
    store.fetchAriaMetrics(iid);
    store.fetchThreadPoolMetrics(iid);
    store.fetchReplicationChannels(iid);
  }
});

onTimeRangeChange(() => {
  if (store.instances.length === 0) return;
  const iid = store.instances[0].id;
  store.fetchOverviewStats();
  store.fetchQueryCacheMetrics(iid);
  store.fetchAriaMetrics(iid);
  store.fetchThreadPoolMetrics(iid);
  store.fetchReplicationChannels(iid);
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
        {{ t('monitoring.database.mariadb.overview.loadingInstances') }}
      </p>
    </div>
    <DbEmptyState
      v-else-if="store.instances.length === 0"
      icon="carbon:data-base"
      :title="t('monitoring.database.mariadb.overview.emptyTitle')"
      :subtitle="t('monitoring.database.mariadb.overview.emptySubtitle')"
      :action-label="t('monitoring.database.mariadb.overview.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <template v-else>
      <TfoPageHeader
        :title="t('monitoring.database.mariadb.overview.title')"
        icon="data-base"
        :subtitle="t('monitoring.database.mariadb.overview.subtitle')"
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

      <DbInstanceFilter engine-type="mariadb" />

      <TfoDataTable
        exportable
        :export-filename="'mariadb-overview'"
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
        :title="t('monitoring.database.mariadb.overview.fleetHealth')"
        icon="carbon:health-cross"
      >
        <div class="grid grid--2">
          <TfoHealthDonut
            :title="t('monitoring.database.mariadb.overview.fleetHealth')"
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
        :title="t('monitoring.database.mariadb.overview.performanceMetrics')"
        icon="carbon:chart-line-data"
        v-model:collapsed="collapsedMetrics"
      >
        <template #actions>
          <span class="section-badge badge-success"><span class="badge-number">30</span> {{ t('monitoring.database.mariadb.overview.chartsWord') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          db-type="mariadb"
        />
      </TfoSectionCard>

      <div v-if="firstInstanceId" class="charts-grid-2">
        <QueryCacheSection :instance-id="firstInstanceId" />
        <AriaEngineSection :instance-id="firstInstanceId" />
      </div>

      <div v-if="firstInstanceId" class="charts-grid-2">
        <ThreadPoolSection :instance-id="firstInstanceId" />
        <MultiSourceReplicationSection :instance-id="firstInstanceId" />
      </div>
    </template>

    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mariadb/MariadbOverviewView.scss"></style>

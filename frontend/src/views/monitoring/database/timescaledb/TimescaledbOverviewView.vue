<template>
  <div>
    <DbEmptyState
      v-if="!hasInstances && !loading"
      icon="carbon:data-base"
      :title="t('monitoring.database.timescaledb.emptyTitle')"
      :subtitle="t('monitoring.database.timescaledb.emptySubtitle')"
      :action-label="t('monitoring.database.timescaledb.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <div
      v-else
      class="page"
    >
      <TfoPageHeader
        :title="t('monitoring.database.timescaledb.title')"
        icon="data-base"
      >
        <template #actions>
          <n-button
            type="primary"
            @click="$router.push('/db-monitoring/timescaledb/instances')"
          >
            {{ t('monitoring.database.timescaledb.viewAllInstances') }}
          </n-button>
        </template>
      </TfoPageHeader>

      <div class="stats-panel-grid">
        <TfoStatCard
          v-for="panel in panels"
          :key="panel.title"
          :label="panel.title"
          :value="panel.value ?? '--'"
          :icon="panel.icon ?? 'carbon:data-base'"
          :accent="(panel.color as any) ?? 'primary'"
          :unit="panel.unit"
        />
      </div>

      <DbInstanceFilter engine-type="timescaledb" />

      <TfoSectionCard
        :title="t('monitoring.database.shared.instances')"
        icon="carbon:data-base"
      >
        <template #actions>
          <span class="section-badge badge-warning"><span class="badge-number">{{ store.instances.length }}</span> {{ t('monitoring.database.timescaledb.instancesLabel') }}</span>
        </template>
        <div class="table-content">
          <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'timescaledb-timescaledb-overview-view'"
            :columns="instanceColumns"
            :data="store.instances.slice(0, 5)"
            :loading="store.loading"
            :scroll-x="1070"
            clickable
            @row-click="(row: any) => router.push({ name: 'DbInventoryDetail', params: { id: row.id } })"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.timescaledb.fleetHealth')"
        icon="carbon:health-cross"
      >
        <div class="grid grid--2">
          <TfoHealthDonut
            :title="t('monitoring.database.timescaledb.fleetHealth')"
            icon="carbon:health-cross"
            :segments="healthSegments"
            :loading="loading"
            :total-label="t('monitoring.database.shared.instances')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.shared.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="loading"
            :total-label="t('monitoring.database.shared.instances')"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        v-if="firstInstanceId"
        :title="t('monitoring.database.timescaledb.performanceMetrics')"
        icon="carbon:chart-line-data"
        v-model:collapsed="collapsedMetrics"
      >
        <template #actions>
          <span class="section-badge badge-success"><span class="badge-number">62</span> {{ t('monitoring.database.timescaledb.chartsLabel') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          db-type="timescaledb"
        />
      </TfoSectionCard>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, computed, h, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { NTag } from 'naive-ui';
import { useDbTimescaledbStore } from '@/store/db-monitoring-timescaledb';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import { useDbEngineInstances } from '@/composables/useDbEngineInstances';
import { TfoStatCard, TfoPageHeader, TfoHealthDonut, TfoSectionCard } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import DbMetricsRenderer from '@/components/db-monitoring/DbMetricsRenderer.vue';
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue';
import { DbEmptyState } from '@/components/db-monitoring';

const { t } = useI18n();
const router = useRouter();
const store = useDbTimescaledbStore();
const { onTimeRangeChange } = useDbGlobalTimeRange();
const inventoryStore = useDbInventoryStore();
const { hasInstances, loading } = useDbEngineInstances('timescaledb');

const firstInstanceId = computed(() =>
  store.instances[0]?.id || '',
);
const collapsedMetrics = ref(false);

const stats = computed(() => store.overviewStats);

const healthSegments = computed(() => [
  { label: t('monitoring.database.shared.healthy'), value: stats.value?.healthyInstances ?? 0, color: '#18a058' },
  { label: t('monitoring.database.shared.warning'), value: stats.value?.warningInstances ?? 0, color: '#f0a020' },
  { label: t('monitoring.database.shared.offline'), value: stats.value?.offlineInstances ?? 0, color: '#d03050' },
]);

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

const STAT_PANEL_IDS = ['DBM21401', 'DBM21402', 'DBM21403', 'DBM21404'];
const statValueMap: StatPanelValueMap = {
  DBM21401: computed(() => stats.value?.totalInstances ?? 0),
  DBM21402: computed(() => stats.value?.healthyInstances ?? 0),
  DBM21403: computed(() => stats.value?.warningInstances ?? 0),
  DBM21404: computed(() => stats.value?.offlineInstances ?? 0),
};
const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

type TagType = 'success' | 'warning' | 'error' | 'default' | 'info' | 'primary';

const statusColor = (s: string): TagType => {
  if (s === 'healthy') return 'success';
  if (s === 'warning') return 'warning';
  if (s === 'critical' || s === 'offline') return 'error';
  return 'default';
};

const instanceColumns = computed(() => [
  { title: t('monitoring.database.shared.colName'), subtitle: t('monitoring.database.shared.subInstanceName'), key: 'name', minWidth: 220 },
  { title: t('monitoring.database.shared.colHost'), subtitle: t('monitoring.database.shared.subHostAddress'), key: 'host', width: 160 },
  { title: t('monitoring.database.shared.database'), subtitle: t('monitoring.database.shared.subDatabaseName'), key: 'databaseName', width: 150 },
  { title: t('monitoring.database.timescaledb.colPgVersion'), subtitle: t('monitoring.database.timescaledb.subPgVersion'), key: 'pgVersion', width: 150 },
  { title: t('monitoring.database.timescaledb.colTsdbVersion'), subtitle: t('monitoring.database.timescaledb.subTsdbVersion'), key: 'tsdbVersion', width: 150 },
  {
    title: t('monitoring.database.shared.colStatus'),
    subtitle: t('monitoring.database.shared.subHealthState'),
    key: 'status',
    width: 120,
    render: (row: any) => h(NTag, { type: statusColor(row.status), size: 'small' }, { default: () => row.status }),
  },
  { title: t('monitoring.database.timescaledb.colDistributed'), subtitle: t('monitoring.database.timescaledb.subDistributed'), key: 'isDistributed', width: 120, render: (row: any) => row.isDistributed ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no') },
]);

onMounted(async () => {
  await Promise.all([store.fetchInstances(), store.fetchOverviewStats()]);
});

onTimeRangeChange(() => {
  store.fetchOverviewStats();
});
</script>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/timescaledb/TimescaledbOverviewView.scss"></style>

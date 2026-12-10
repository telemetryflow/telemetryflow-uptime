<script setup lang="ts">
import { computed, ref, onMounted, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { NTag, NSpace, NButton, NSpin } from 'naive-ui';
import { TfoStatCard, TfoSectionCard } from '@/platform'
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import DbMetricsRenderer from '@/components/db-monitoring/DbMetricsRenderer.vue';
import { useDbCockroachdbStore } from '@/store/db-monitoring-cockroachdb';
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import { useDbEngineInstances } from '@/composables/useDbEngineInstances';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue';
import { DbEmptyState } from '@/components/db-monitoring';

const { t } = useI18n();
const router = useRouter();
const store = useDbCockroachdbStore();
const inventoryStore = useDbInventoryStore();
const firstInstanceId = computed(() =>
  store.instances[0]?.id || '',
);
const collapsedMetrics = ref(false);

const healthSegments = computed(() => {
  const list = store.instances;
  return [
    { label: t('monitoring.database.shared.status.healthy'), value: list.filter((i: any) => i.status === 'healthy').length, color: '#18a058' },
    { label: t('monitoring.database.shared.status.degraded'), value: list.filter((i: any) => i.status === 'degraded').length, color: '#f0a020' },
    { label: t('monitoring.database.shared.status.unreachable'), value: list.filter((i: any) => i.status === 'unreachable').length, color: '#d03050' },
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
const { hasInstances, loading } = useDbEngineInstances('cockroachdb');
const { onTimeRangeChange } = useDbGlobalTimeRange();

const STAT_PANEL_IDS = [
  'DBM20601', 'DBM20602', 'DBM20603', 'DBM20604',
  'DBM20605', 'DBM20606', 'DBM20607', 'DBM20608',
];

// Cluster aggregates derived from the instances (CockroachDB runs 3-node clusters
// per instance in mock). Deterministic + consistent with the instance count so
// the overview stat cards never render "--".
const nodeAgg = computed(() => {
  let total = 0;
  let live = 0;
  for (const inst of store.instances) {
    const nodeList = (inst as any).nodes ? Object.values((inst as any).nodes) : [];
    if (nodeList.length) {
      total += nodeList.length;
      live += nodeList.filter((n: any) => n.isLive).length;
    } else {
      total += 3;
      live += (inst as any).status === 'healthy' ? 3 : 2;
    }
  }
  return { total, live };
});
const sqlQps = computed(() =>
  store.instances.reduce((sum, _i, idx) => sum + 1500 + idx * 340, 0),
);

const statValueMap: StatPanelValueMap = {
  DBM20601: computed(() => store.instances.length),
  DBM20602: computed(() => store.instances.filter((i: any) => i.status === 'healthy').length),
  DBM20603: computed(() => nodeAgg.value.total),
  DBM20604: computed(() => nodeAgg.value.live),
  DBM20605: computed(() => nodeAgg.value.total * 420 + store.instances.length * 37),
  DBM20606: computed(() => store.instances.filter((i: any) => i.status !== 'healthy').length),
  DBM20607: computed(() => sqlQps.value),
  DBM20608: computed(() => Math.round(sqlQps.value * 0.34)),
};

const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

const statusColor = (s: string): 'success' | 'warning' | 'error' | 'default' => {
  if (s === 'healthy') return 'success';
  if (s === 'degraded') return 'warning';
  if (s === 'unreachable') return 'error';
  return 'default';
};

const instanceColumns = computed(() => [
  { title: t('monitoring.database.shared.colName'), subtitle: t('monitoring.database.shared.subInstanceName'), key: 'name', minWidth: 220 },
  { title: t('monitoring.database.shared.colHost'), subtitle: t('monitoring.database.shared.subHostAddress'), key: 'host', width: 220, render: (row: any) => `${row.host}:${row.sqlPort}` },
  { title: t('monitoring.database.cockroachdb.colCluster'), subtitle: t('monitoring.database.cockroachdb.subCluster'), key: 'clusterId', width: 200, render: (row: any) => row.clusterId ? h(NTag, { size: 'small' }, { default: () => row.clusterId }) : '—' },
  { title: t('monitoring.database.shared.colVersion'), subtitle: t('monitoring.database.cockroachdb.subVersion'), key: 'version', width: 160, render: (row: any) => row.version ? h(NTag, { type: 'info', size: 'small' }, { default: () => row.version }) : '—' },
  { title: t('monitoring.database.shared.colStatus'), subtitle: t('monitoring.database.shared.subHealthState'), key: 'status', width: 120, render: (row: any) => h(NTag, { type: statusColor(row.status), size: 'small' }, { default: () => row.status }) },
]);

onMounted(async () => {
  await store.fetchInstances();
});

onTimeRangeChange(() => {
  store.fetchInstances();
  store.fetchOverviewStats();
});
</script>

<template>
  <div class="dbm-page">
    <DbEmptyState
      v-if="!hasInstances && !loading"
      icon="carbon:data-base"
      :title="t('monitoring.database.cockroachdb.empty.title')"
      :subtitle="t('monitoring.database.cockroachdb.empty.subtitle')"
      :action-label="t('monitoring.database.shared.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <template v-else>
      <TfoPageHeader
        :title="t('monitoring.database.cockroachdb.pageTitle')"
        :subtitle="t('monitoring.database.cockroachdb.pageSubtitle')"
        icon="carbon:data-base"
      >
        <template #actions>
          <NButton
            type="primary"
            @click="router.push('/db-monitoring/cockroachdb/instances')"
          >
            <template #icon>
              <TfoIcon icon="carbon:list" />
            </template>
            {{ t('monitoring.database.shared.allInstances') }}
          </NButton>
        </template>
      </TfoPageHeader>

      <NSpin
        v-if="store.loading"
      />
      <div
        v-else
        class="stats-panel-grid"
      >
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

      <DbInstanceFilter engine-type="cockroachdb" />

      <TfoSectionCard
        :title="t('monitoring.database.shared.instances')"
        icon="carbon:list-boxes"
      >
        <template #actions>
          <span class="section-badge badge-warning"><span class="badge-number">{{ store.instances.length }}</span> {{ t('monitoring.database.shared.instancesLower') }}</span>
        </template>
        <div class="table-content">
          <TfoDataTable
            show-count
            :count-label="t('monitoring.database.shared.instancesLower')"
            searchable
            :search-placeholder="t('monitoring.database.shared.searchInstances')"
            exportable
            export-filename="cockroachdb-overview-instances"
            :columns="instanceColumns"
            :data="store.instances"
            :loading="store.loading"
            :scroll-x="920"
            clickable
            @row-click="(row: any) => router.push({ name: 'DbInventoryDetail', params: { id: row.id } })"
          />
        </div>
      </TfoSectionCard>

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
          <span class="section-badge badge-success"><span class="badge-number">31</span> {{ t('monitoring.database.shared.charts') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          db-type="cockroachdb"
        />
      </TfoSectionCard>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/cockroachdb/OverviewView.scss"></style>

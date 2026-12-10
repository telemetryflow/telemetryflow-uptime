<script setup lang="ts">
import { ref, computed, onMounted, watch, h } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoPageHeader, TfoBadge, TfoHealthDonut, TfoSectionCard } from '@/platform'
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { NTag, NSpace, NButton } from "naive-ui";
import DbMetricsRenderer from "@/components/db-monitoring/DbMetricsRenderer.vue";
import { useDbSqlite3Store } from "@/store/db-monitoring-sqlite3";
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import { useDbEngineInstances } from "@/composables/useDbEngineInstances";
import { useDbGlobalTimeRange } from "@/composables/useDbGlobalTimeRange";
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue';
import { DbEmptyState } from '@/components/db-monitoring';

const router = useRouter();
const { t } = useI18n();
const store = useDbSqlite3Store();
const inventoryStore = useDbInventoryStore();
const { hasInstances, loading } = useDbEngineInstances('sqlite3');
const { onTimeRangeChange } = useDbGlobalTimeRange();

const firstInstanceId = computed(() =>
  store.databases[0]?.id || '',
);
const collapsedMetrics = ref(false);

const healthSegments = computed(() => {
  const list = store.databases;
  return [
    { label: t('monitoring.database.shared.status.healthy'), value: list.filter((d: any) => d.status === 'healthy').length, color: '#18a058' },
    { label: t('monitoring.database.shared.status.warning'), value: list.filter((d: any) => d.status === 'warning').length, color: '#f0a020' },
    { label: t('monitoring.database.shared.status.critical'), value: list.filter((d: any) => d.status === 'critical').length, color: '#d03050' },
  ];
});

const ENV_COLORS = ['#2080f0', '#18a058', '#f0a020', '#d03050', '#8a2be2', '#0891b2', '#e11d48'];

// Second Fleet-Health widget: distribution of instances by environment
// (falls back to provider grouping when environment is not set).
const envSegments = computed(() => {
  const list = store.databases;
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

const statusColor = (s: string) => {
  if (s === "healthy") return "success";
  if (s === "warning") return "warning";
  if (s === "critical") return "error";
  return "default";
};

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

const databaseColumns = computed(() => [
  { title: t('monitoring.database.shared.colName'), subtitle: t('monitoring.database.shared.subInstanceName'), key: 'name', minWidth: 220 },
  { title: t('monitoring.database.sqlite3.colFilePath'), subtitle: t('monitoring.database.sqlite3.subFilePath'), key: 'filePath', width: 260, ellipsis: { tooltip: true } },
  { title: t('monitoring.database.sqlite3.colFileSize'), subtitle: t('monitoring.database.sqlite3.subFileSize'), key: 'fileSize', width: 120, render: (row: any) => formatBytes(row.fileSize) },
  { title: t('monitoring.database.sqlite3.colJournalMode'), subtitle: t('monitoring.database.sqlite3.subJournalMode'), key: 'journalMode', width: 140, render: (row: any) => h(NTag, { type: 'info', size: 'small' }, { default: () => row.journalMode }) },
  { title: t('monitoring.database.shared.colStatus'), subtitle: t('monitoring.database.shared.subHealthState'), key: 'status', width: 120, render: (row: any) => h(TfoBadge, { variant: statusColor(row.status) }, { default: () => row.status }) },
]);

const STAT_PANEL_IDS = ['DBM21301', 'DBM21302', 'DBM21303', 'DBM21304'];
const statValueMap: StatPanelValueMap = {
  DBM21301: computed(() => store.overview?.totalInstances ?? store.databases.length),
  DBM21302: computed(() => formatBytes(store.totalFileSize)),
  DBM21303: computed(() => store.walModeCount),
  DBM21304: computed(() => (store.overview?.warningInstances ?? 0) + (store.overview?.criticalInstances ?? 0)),
};
const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

onMounted(async () => {
  await Promise.all([store.fetchOverview(), store.fetchDatabases()]);
});

onTimeRangeChange(() => {
  store.fetchOverview();
  store.fetchDatabases();
});
</script>

<template>
  <div class="page">
    <DbEmptyState
      v-if="!hasInstances && !loading"
      icon="carbon:data-base"
      :title="t('monitoring.database.sqlite3.empty.title')"
      :subtitle="t('monitoring.database.sqlite3.empty.subtitle')"
      :action-label="t('monitoring.database.shared.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <template v-else>
      <TfoPageHeader
        :title="t('monitoring.database.sqlite3.title')"
        icon="data-base"
      >
        <template #actions>
          <NSpace>
            <NButton
              type="primary"
              @click="router.push('/db-monitoring/sqlite3/instances')"
            >
              <template #icon>
                <TfoIcon icon="carbon:list" />
              </template>
              {{ t('monitoring.database.sqlite3.allDatabases') }}
            </NButton>
          </NSpace>
        </template>
      </TfoPageHeader>

      <div class="stats-panel-grid">
        <TfoStatCard
          v-for="panel in panels"
          :key="panel.title"
          :label="panel.title"
          :value="panel.value ?? '--'"
          :icon="panel.icon ?? 'carbon:data-base'"
          :accent="panel.color === 'purple' ? 'primary' : (panel.color ?? 'primary')"
          :unit="panel.unit"
        />
      </div>

      <DbInstanceFilter engine-type="sqlite3" />

      <TfoSectionCard
        :title="t('monitoring.database.shared.databases')"
        icon="carbon:data-base"
      >
        <template #actions>
          <span class="section-badge badge-warning"><span class="badge-number">{{ store.databases.length }}</span> {{ t('monitoring.database.shared.databasesLower') }}</span>
        </template>
        <div class="table-content">
          <TfoDataTable
            show-count
            :count-label="t('monitoring.database.shared.databasesLower')"
            searchable
            :search-placeholder="t('monitoring.database.shared.searchDatabases')"
            exportable
            export-filename="sqlite3-overview-databases"
            :columns="databaseColumns"
            :data="store.databases"
            :loading="store.loadingDatabases"
            :scroll-x="860"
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
            :loading="loading"
            :total-label="t('monitoring.database.shared.databases')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.shared.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="loading"
            :total-label="t('monitoring.database.shared.databases')"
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
          <span class="section-badge badge-success"><span class="badge-number">28</span> {{ t('monitoring.database.shared.charts') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          db-type="sqlite3"
        />
      </TfoSectionCard>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/sqlite3/Sqlite3OverviewView.scss"></style>

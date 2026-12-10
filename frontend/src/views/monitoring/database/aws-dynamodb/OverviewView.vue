<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import {
  NCard,
  NSpin,
  NSpace,
  NTag,
  NButton,
} from 'naive-ui';
import { TfoStatCard, TfoHealthDonut, TfoSectionCard } from '@/platform'
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import type { DataTableColumns } from 'naive-ui';
import { useDbAwsDynamodbStore } from '@/store/db-monitoring-aws-dynamodb';
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import { useDbEngineInstances } from '@/composables/useDbEngineInstances';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import type { DynamoDBTable } from '@/types/db-monitoring-aws-dynamodb';
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue';
import DbMetricsRenderer from '@/components/db-monitoring/DbMetricsRenderer.vue';
import { DbEmptyState } from '@/components/db-monitoring';

const { t } = useI18n();
const router = useRouter();
const store = useDbAwsDynamodbStore();
const inventoryStore = useDbInventoryStore();
const { hasInstances, loading } = useDbEngineInstances('dynamodb');
const { onTimeRangeChange } = useDbGlobalTimeRange();

const firstInstanceId = computed(() =>
  store.instances[0]?.id || '',
);
const collapsedMetrics = ref(false);

const healthSegments = computed(() => {
  const list = store.tables;
  return [
    { label: t('monitoring.database.awsDynamodb.health.active'), value: list.filter((t: any) => t.tableStatus === 'ACTIVE').length, color: '#18a058' },
    { label: t('monitoring.database.awsDynamodb.health.updating'), value: list.filter((t: any) => ['CREATING', 'UPDATING'].includes(t.tableStatus)).length, color: '#f0a020' },
    { label: t('monitoring.database.awsDynamodb.health.critical'), value: list.filter((t: any) => ['DELETING', 'ARCHIVED', 'FAILED'].includes(t.tableStatus)).length, color: '#d03050' },
  ];
});

const ENV_COLORS = ['#2080f0', '#18a058', '#f0a020', '#d03050', '#8a2be2', '#0891b2', '#e11d48'];

// Second Fleet-Health widget: distribution of instances by environment
// (falls back to provider grouping when environment is not set).
const envSegments = computed(() => {
  const list = store.tables;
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

const totalTables = computed(() => store.tables.length);

const activeTables = computed(() =>
  store.tables.filter((t) => t.tableStatus === 'ACTIVE').length,
);
const throttledTables = computed(() =>
  store.tables.filter((t) => (t.throttleCount24h ?? 0) > 0).length,
);
const globalTables = computed(() =>
  store.tables.filter((t) => (t.replicaRegions?.length ?? 0) > 0).length,
);
const totalSizeBytes = computed(() =>
  store.tables.reduce((sum, t) => sum + (t.sizeBytes ?? 0), 0),
);
const totalItems = computed(() =>
  store.tables.reduce((sum, t) => sum + (t.itemCount ?? 0), 0),
);
const provisionedTables = computed(() =>
  store.tables.filter((t) => t.billingMode === 'PROVISIONED').length,
);
const payPerRequestTables = computed(() =>
  store.tables.filter((t) => t.billingMode === 'PAY_PER_REQUEST').length,
);

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

const STAT_PANEL_IDS = ['DBM20301', 'DBM20302', 'DBM20303', 'DBM20304', 'DBM20305'];
const statValueMap: StatPanelValueMap = {
  DBM20301: computed(() => totalTables.value),
  DBM20302: computed(() => activeTables.value),
  DBM20303: computed(() => throttledTables.value),
  DBM20304: computed(() => globalTables.value),
  DBM20305: computed(() => formatBytes(totalSizeBytes.value)),
};
const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

// Top 5 tables by size
const topTables = computed(() =>
  [...store.tables]
    .sort((a, b) => (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0))
    .slice(0, 5),
);

const topTableColumns = computed<DataTableColumns<DynamoDBTable>>(() => [
  {
    title: t('monitoring.database.awsDynamodb.columns.tableName'),
    subtitle: t('monitoring.database.awsDynamodb.columns.tableNameSub'),
    key: 'name',
    minWidth: 220,
    render: (row) =>
      h(
        NButton,
        {
          text: true,
          type: 'primary',
          onClick: () =>
            router.push({
              name: 'DbInventoryDetail',
              params: { id: row.id },
            }),
        },
        () => row.name,
      ),
  },
  {
    title: t('monitoring.database.shared.status'),
    subtitle: t('monitoring.database.awsDynamodb.columns.statusSub'),
    key: 'tableStatus',
    width: 120,
    render: (row) => {
      const status = row.tableStatus;
      const type: 'success' | 'warning' | 'error' | 'default' =
        status === 'ACTIVE'
          ? 'success'
          : status === 'CREATING' || status === 'UPDATING'
            ? 'warning'
            : status === 'DELETING' || status === 'ARCHIVED'
              ? 'error'
              : 'default';
      return h(NTag, { type, size: 'small' }, () => status);
    },
  },
  {
    title: t('monitoring.database.awsDynamodb.columns.items'),
    subtitle: t('monitoring.database.awsDynamodb.columns.itemsSub'),
    key: 'itemCount',
    width: 110,
    render: (row) => formatNumber(row.itemCount ?? 0),
  },
  {
    title: t('monitoring.database.awsDynamodb.columns.size'),
    subtitle: t('monitoring.database.awsDynamodb.columns.sizeSub'),
    key: 'sizeBytes',
    width: 110,
    render: (row) => formatBytes(row.sizeBytes ?? 0),
  },
  {
    title: t('monitoring.database.awsDynamodb.columns.throttles24h'),
    subtitle: t('monitoring.database.awsDynamodb.columns.throttles24hSub'),
    key: 'throttleCount24h',
    width: 130,
    render: (row) => {
      const count = row.throttleCount24h ?? 0;
      return h(
        NTag,
        {
          type: count > 0 ? 'error' : 'success',
          size: 'small',
        },
        () => count.toString(),
      );
    },
  },
]);

import { h } from 'vue';

function navigateToInstances() {
  router.push({ name: 'DbAwsDynamodbInstances' });
}

onMounted(async () => {
  await Promise.all([store.fetchInstances(), store.fetchTables()]);
});

onTimeRangeChange(() => {
  store.fetchInstances();
  store.fetchTables();
});
</script>

<template>
  <div class="page">
    <DbEmptyState
      v-if="!hasInstances && !loading"
      icon="carbon:cloud"
      :title="t('monitoring.database.awsDynamodb.overview.emptyTitle')"
      :subtitle="t('monitoring.database.awsDynamodb.overview.emptySubtitle')"
      :action-label="t('monitoring.database.awsDynamodb.overview.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <template v-else>
      <TfoPageHeader :title="t('monitoring.database.awsDynamodb.overview.title')">
        <template #actions>
          <NSpace align="center">
            <NButton
              type="primary"
              @click="navigateToInstances"
            >
              <template #icon>
                <TfoIcon icon="carbon:table" />
              </template>
              {{ t('monitoring.database.awsDynamodb.overview.viewAllTables') }}
            </NButton>
          </NSpace>
        </template>
      </TfoPageHeader>

      <!-- Stat Cards (mandatory first content block) -->
      <NSpin
        v-if="store.loading"
      />
      <div
        v-else
        class="grid grid--stats"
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
        <TfoStatCard
          :label="t('monitoring.database.awsDynamodb.stats.totalItems')"
          :value="formatNumber(totalItems ?? 0)"
          icon="carbon:data-table"
          accent="info"
        />
        <TfoStatCard
          :label="t('monitoring.database.awsDynamodb.stats.provisioned')"
          :value="provisionedTables ?? 0"
          icon="carbon:meter"
          accent="warning"
        />
        <TfoStatCard
          :label="t('monitoring.database.awsDynamodb.stats.payPerRequest')"
          :value="payPerRequestTables ?? 0"
          icon="carbon:flash"
          accent="success"
        />
      </div>

      <DbInstanceFilter engine-type="dynamodb" />

      <!-- Top 5 Tables by Size -->
      <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="dynamodb-overview"
        :title="t('monitoring.database.awsDynamodb.overview.top5TablesBySize')"
        icon="carbon:table"
        :columns="topTableColumns"
        :data="topTables"
        :row-key="(row: DynamoDBTable) => row.id"
        :loading="store.loading"
        :scroll-x="690"
      />

      <TfoSectionCard
        :title="t('monitoring.database.awsDynamodb.overview.fleetHealth')"
        icon="carbon:health-cross"
      >
        <div class="grid grid--2">
          <TfoHealthDonut
            :title="t('monitoring.database.awsDynamodb.overview.fleetHealth')"
            icon="carbon:health-cross"
            :segments="healthSegments"
            :loading="store.loading"
            :total-label="t('monitoring.database.awsDynamodb.overview.tables')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.shared.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="store.loading"
            :total-label="t('monitoring.database.awsDynamodb.overview.tables')"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        v-if="firstInstanceId"
        :title="t('monitoring.database.awsDynamodb.overview.performanceMetrics')"
        icon="carbon:chart-line-data"
        v-model:collapsed="collapsedMetrics"
      >
        <template #actions>
          <span class="section-badge badge-success"><span class="badge-number">42</span> {{ t('monitoring.database.awsDynamodb.overview.charts') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          db-type="dynamodb"
        />
      </TfoSectionCard>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-dynamodb/OverviewView.scss"></style>

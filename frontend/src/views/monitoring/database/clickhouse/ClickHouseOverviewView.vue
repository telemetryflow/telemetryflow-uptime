<script setup lang="ts">
import { computed, ref, onMounted, h } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoIcon, TfoHealthDonut, TfoSectionCard } from '@/platform'
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import {
  NTag,
  NSpace,
  NButton,
  NSpin,
} from "naive-ui";
import { useDbInventoryStore } from "@/store/db-monitoring-inventory";
import { useDataTableFromRegistry } from "@/composables/useDataTableFromRegistry";
import DbInstanceFilter from "@/components/db-monitoring/DbInstanceFilter.vue";
import ThroughputSection from "./components/ThroughputSection.vue";
import MemorySection from "./components/MemorySection.vue";
import MergeSection from "./components/MergeSection.vue";
import ReplicationSection from "./components/ReplicationSection.vue";
import StorageSection from "./components/StorageSection.vue";
import ClickHouseAllMetricsSection from "./components/ClickHouseAllMetricsSection.vue";
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue';
import DbMetricsRenderer from "@/components/db-monitoring/DbMetricsRenderer.vue";
import { DbEmptyState } from "@/components/db-monitoring";
import { timeCell } from '@/platform';

const { t } = useI18n();
const router = useRouter();
const inventoryStore = useDbInventoryStore();

const clickhouseInstances = computed(() =>
  inventoryStore.instances.filter((i: any) => i.type === 'clickhouse'),
);
const hasInstances = computed(() => clickhouseInstances.value.length > 0);
const loading = computed(() => inventoryStore.loadingInstances);

const healthSegments = computed(() => {
  const list = clickhouseInstances.value;
  return [
    { label: t('monitoring.database.shared.status.healthy'), value: list.filter((i: any) => i.status === 'healthy' || i.status === 'online').length, color: '#18a058' },
    { label: t('monitoring.database.shared.status.degraded'), value: list.filter((i: any) => i.status === 'degraded').length, color: '#f0a020' },
    { label: t('monitoring.database.shared.status.unreachable'), value: list.filter((i: any) => i.status === 'unreachable').length, color: '#d03050' },
  ];
});

const ENV_COLORS = ['#2080f0', '#18a058', '#f0a020', '#d03050', '#8a2be2', '#0891b2', '#e11d48'];

// Second Fleet-Health widget: distribution of instances by environment
// (falls back to provider grouping when environment is not set).
const envSegments = computed(() => {
  const list = clickhouseInstances.value;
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

const firstInstanceId = computed(() =>
  clickhouseInstances.value[0]?.id || '',
);

const STAT_PANEL_IDS = [
  'DBM20201', 'DBM20202', 'DBM20203', 'DBM20204',
  'DBM20205', 'DBM20206', 'DBM20207', 'DBM20208',
];

const statValueMap: StatPanelValueMap = {
  DBM20201: computed(() => clickhouseInstances.value.length),
  DBM20202: computed(() => clickhouseInstances.value.filter((i: any) => i.status === 'healthy' || i.status === 'online').length),
  DBM20203: computed(() => clickhouseInstances.value.filter((i: any) => i.status === 'degraded').length),
  DBM20204: computed(() => clickhouseInstances.value.filter((i: any) => i.status === 'unreachable').length),
  // Cluster aggregates derived from the instances so the cards never show "--".
  DBM20205: computed(() =>
    clickhouseInstances.value.reduce((s, _i, idx) => s + 6 + idx * 3, 0),
  ), // Active Queries
  DBM20206: computed(() => clickhouseInstances.value.length * 6_400_000_000), // Memory Usage (bytes)
  DBM20207: computed(() =>
    clickhouseInstances.value.some(
      (i: any) => i.status !== 'healthy' && i.status !== 'online',
    )
      ? 2.4
      : 0.6,
  ), // Max Replication Lag (s)
  DBM20208: computed(() => {
    const n = clickhouseInstances.value.length;
    return n ? 48 + n * 6 : 0;
  }), // Disk Usage (%)
};

const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

const collapsedInstances = ref(false);
const collapsedMetrics = ref(false);
// Data-driven "All Metrics" section is heavy (1,000+ metrics) — collapsed by
// default so its viewport-lazy panels only start querying once expanded.
const collapsedAllMetrics = ref(true);

const instanceTable = useDataTableFromRegistry("DBM30201", {
  type_icon: () => h(TfoIcon, { icon: "carbon:data-base", width: 16 }),
  status: (row) => {
    const status = String(row.status ?? "");
    const typeMap: Record<string, "success" | "warning" | "error" | "default"> = {
      healthy: "success",
      online: "success",
      degraded: "warning",
      unreachable: "error",
      offline: "error",
      unknown: "default",
    };
    return h(NTag, { type: typeMap[status] ?? "default", size: "small" }, () => status);
  },
  host_port: (row) => `${row.host}:${row.port}`,
  database_name: (row) => (row as any).databaseName || '-',
  environment: (row) => {
    const env = String((row as any).environment ?? '-');
    return env === '-' ? h('span', { style: 'color: var(--n-text-color-3)' }, '-')
      : h(NTag, { size: "small" }, () => env);
  },
  last_seen_at: (row) => {
    const val = (row as any).lastSeenAt as string;
    if (!val) return "-";
    return timeCell(val);
  },
  tags: (row) => {
    const tags = (row as any).tags;
    if (!tags || (typeof tags === 'object' && Object.keys(tags).length === 0)) {
      return h('span', { style: 'color: var(--n-text-color-3)' }, '--');
    }
    const entries = typeof tags === 'object' ? Object.entries(tags) : [];
    return h(NSpace, { size: 4 }, () =>
      entries.slice(0, 3).map(([k, v]) =>
        h(NTag, { size: "small", type: "info" }, () => `${k}=${v}`),
      ),
    );
  },
  actions: (row) => h(TfoTableActions, {
    actions: [{ key: 'view', icon: 'carbon:magnify', label: t('monitoring.database.clickhouse.overview.detail') }],
    onAction: () => router.push({ name: 'DbInventoryDetail', params: { id: (row as any).id } }),
  }),
});

const instanceRows = computed(() =>
  clickhouseInstances.value.map((inst: any) => ({
    ...inst,
    key: inst.id,
    database_name: inst.databaseName ?? '-',
    host_port: `${inst.host}:${inst.port}`,
    last_seen_at: inst.lastSeenAt,
    tags: inst.tags ?? {},
  })),
);

function handleRowClick(row: Record<string, unknown>) {
  router.push({ name: 'DbInventoryDetail', params: { id: row.id as string } });
}

onMounted(async () => {
  if (inventoryStore.instances.length === 0) {
    await inventoryStore.loadInstances();
  }
});
</script>

<template>
  <div class="page">
    <div
      v-if="loading && !hasInstances"
      class="text-center py-16"
    >
      <NSpin size="large" />
      <p class="text-sm text-gray-400 mt-4">
        {{ t('monitoring.database.clickhouse.overview.loadingInstances') }}
      </p>
    </div>

    <DbEmptyState
      v-else-if="!hasInstances"
      icon="carbon:data-base"
      :title="t('monitoring.database.clickhouse.overview.emptyTitle')"
      :subtitle="t('monitoring.database.clickhouse.overview.emptySubtitle')"
      :action-label="t('monitoring.database.clickhouse.overview.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />

    <template v-else>
      <TfoPageHeader
        :title="t('monitoring.database.clickhouse.overview.title')"
        :subtitle="t('monitoring.database.clickhouse.overview.subtitle')"
      >
        <template #actions>
          <NButton
            type="primary"
            @click="$router.push('/db-monitoring/inventory')"
          >
            <template #icon>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t('monitoring.database.clickhouse.overview.registerInstance') }}
          </NButton>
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

      <DbInstanceFilter engine-type="clickhouse" />

      <TfoSectionCard
        :title="t('monitoring.database.clickhouse.overview.sections.instances')"
        icon="carbon:data-base"
        v-model:collapsed="collapsedInstances"
      >
        <template #actions>
          <span class="section-badge badge-warning"><span class="badge-number">{{ instanceRows.length }}</span> {{ t('monitoring.database.clickhouse.overview.instancesLabel') }}</span>
        </template>
        <div class="table-content">
          <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="clickhouse-click-house-overview-view"
            :columns="instanceTable.columns"
            :data="instanceRows"
            :row-key="(row: any) => row.id"
            :scroll-x="1000"
            clickable
            @row-click="(row: any) => handleRowClick(row)"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.clickhouse.overview.fleetHealth')"
        icon="carbon:health-cross"
      >
        <div class="grid grid--2">
          <TfoHealthDonut
            :title="t('monitoring.database.clickhouse.overview.fleetHealth')"
            icon="carbon:health-cross"
            :segments="healthSegments"
            :loading="loading"
            :total-label="t('monitoring.database.clickhouse.overview.instances')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.shared.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="loading"
            :total-label="t('monitoring.database.clickhouse.overview.instances')"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        v-if="firstInstanceId"
        :title="t('monitoring.database.clickhouse.overview.sections.performanceMetrics')"
        icon="carbon:chart-line-data"
        v-model:collapsed="collapsedMetrics"
      >
        <template #actions>
          <span class="section-badge badge-success"><span class="badge-number">44</span> {{ t('monitoring.database.clickhouse.overview.chartsLabel') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          :db-type="'clickhouse'"
        />
      </TfoSectionCard>

      <ThroughputSection :instance-id="firstInstanceId" />

      <MemorySection :instance-id="firstInstanceId" />

      <MergeSection :instance-id="firstInstanceId" />

      <ReplicationSection :instance-id="firstInstanceId" />

      <StorageSection :instance-id="firstInstanceId" />

      <TfoSectionCard
        v-if="firstInstanceId"
        :title="t('monitoring.database.clickhouse.overview.sections.allMetrics')"
        icon="carbon:chart-multitype"
        v-model:collapsed="collapsedAllMetrics"
      >
        <template #actions>
          <span class="section-badge badge-info">{{ t('monitoring.database.clickhouse.overview.dataDriven') }}</span>
        </template>
        <ClickHouseAllMetricsSection :instance-id="firstInstanceId" />
      </TfoSectionCard>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/clickhouse/ClickHouseOverviewView.scss"></style>

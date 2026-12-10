<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoIcon, TfoPageHeader, TfoHealthDonut, TfoSectionCard, timeCell, createActionColumn } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import {
  NTag,
  NSpace,
  NButton,
  NSpin,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { useDbPostgresqlStore } from "@/store/db-monitoring-postgresql";
import { useDbInventoryStore } from "@/store/db-monitoring-inventory";
import { useDbGlobalTimeRange } from "@/composables/useDbGlobalTimeRange";
import DbInstanceFilter from "@/components/db-monitoring/DbInstanceFilter.vue";
import { DbEmptyState } from "@/components/db-monitoring";
import InstanceStatPanels from "./components/InstanceStatPanels.vue";
import RegisterInstanceModal from "./components/RegisterInstanceModal.vue";
import DbMetricsRenderer from "@/components/db-monitoring/DbMetricsRenderer.vue";
import { h } from "vue";

const { t } = useI18n();
const router = useRouter();
const store = useDbPostgresqlStore();
const inventoryStore = useDbInventoryStore();
const { onTimeRangeChange } = useDbGlobalTimeRange();

const firstInstanceId = computed(() =>
  store.instances[0]?.id || '',
);

const healthSegments = computed(() => {
  const list = store.instances;
  return [
    { label: t('monitoring.database.shared.healthy'), value: list.filter((i: any) => i.status === 'healthy' || i.status === 'online').length, color: '#18a058' },
    { label: t('monitoring.database.shared.degraded'), value: list.filter((i: any) => i.status === 'degraded').length, color: '#f0a020' },
    { label: t('monitoring.database.shared.unreachable'), value: list.filter((i: any) => i.status === 'unreachable' || i.status === 'offline').length, color: '#d03050' },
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

const showRegisterModal = ref(false);
const collapsedFleet = ref(false);

const statValueMap = computed(() => ({
  DBM20101: computed(() => store.instances.length),
  DBM20102: computed(() => store.overview?.aggregateTPS?.toFixed(1) ?? '--'),
  DBM20103: computed(() => store.overview?.cacheHitRatio?.toFixed(1) ?? '--'),
  DBM20104: computed(() => store.overview?.replicationLagSeconds?.toFixed(3) ?? '--'),
  DBM20105: computed(() => store.overview?.totalDeadTuples ?? '--'),
  DBM20106: computed(() => store.overview?.xidAgePercent?.toFixed(1) ?? '--'),
  DBM20107: computed(() => store.overview?.totalDatabaseSizeBytes
    ? formatBytes(store.overview.totalDatabaseSizeBytes) : '--'),
  DBM20108: computed(() => store.overview?.activeLocks ?? '--'),
}));

function formatBytes(bytes: number): string {
  if (bytes >= 1_073_741_824) return `${(bytes / 1_073_741_824).toFixed(1)} GB`;
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
  if (bytes >= 1_024) return `${(bytes / 1_024).toFixed(1)} KB`;
  return `${bytes} B`;
}

const STATUS_TYPE_MAP: Record<string, "success" | "warning" | "error" | "default"> = {
  healthy: "success",
  online: "success",
  degraded: "warning",
  unreachable: "error",
  offline: "error",
};

const instanceColumns = computed<DataTableColumns<any>>(() => [
  { key: "type_icon", title: "", width: 40, render: () => h(TfoIcon, { icon: "carbon:data-base", width: 16 }) },
  {
    title: t("monitoring.database.postgresql.instCol.name.title"),
    subtitle: t("monitoring.database.postgresql.instCol.name.sub"),
    key: "name",
    minWidth: 200,
    sorter: (a, b) => String(a.name).localeCompare(String(b.name)),
    render: (row) =>
      h("span", {
        class: "cursor-pointer",
        style: "color: var(--n-primary-color)",
        onClick: () => router.push({ name: "DbInventoryDetail", params: { id: row.id } }),
      }, row.displayName || row.name),
  },
  {
    title: t("monitoring.database.postgresql.instCol.hostPort.title"),
    subtitle: t("monitoring.database.postgresql.instCol.hostPort.sub"),
    key: "host_port",
    width: 200,
    render: (row) => `${row.host}:${row.port}`,
  },
  {
    title: t("monitoring.database.postgresql.instCol.database.title"),
    subtitle: t("monitoring.database.postgresql.instCol.database.sub"),
    key: "database_name",
    width: 150,
    render: (row) => row.database_name || row.databaseName || "-",
  },
  {
    title: t("monitoring.database.postgresql.instCol.version.title"),
    subtitle: t("monitoring.database.postgresql.instCol.version.sub"),
    key: "version",
    width: 120,
    render: (row) => row.version || "-",
  },
  {
    title: t("monitoring.database.postgresql.instCol.status.title"),
    subtitle: t("monitoring.database.postgresql.instCol.status.sub"),
    key: "status",
    width: 120,
    render: (row) => {
      const status = String(row.status ?? "");
      return h(NTag, { type: STATUS_TYPE_MAP[status] ?? "default", size: "small" }, () => status);
    },
  },
  {
    title: t("monitoring.database.postgresql.instCol.provider.title"),
    subtitle: t("monitoring.database.postgresql.instCol.provider.sub"),
    key: "provider",
    width: 140,
    render: (row) => (row.provider ? h(NTag, { size: "small" }, () => row.provider) : "-"),
  },
  {
    title: t("monitoring.database.postgresql.instCol.env.title"),
    subtitle: t("monitoring.database.postgresql.instCol.env.sub"),
    key: "environment",
    width: 130,
    render: (row) => {
      const env = String(row.environment ?? "-");
      return env === "-" ? h("span", { style: "color: var(--n-text-color-3)" }, "-")
        : h(NTag, { size: "small" }, () => env);
    },
  },
  {
    title: t("monitoring.database.postgresql.instCol.lastSeen.title"),
    subtitle: t("monitoring.database.postgresql.instCol.lastSeen.sub"),
    key: "last_seen_at",
    width: 160,
    render: (row) => timeCell(row.lastSeenAt as string),
  },
  {
    title: t("monitoring.database.postgresql.instCol.tags.title"),
    subtitle: t("monitoring.database.postgresql.instCol.tags.sub"),
    key: "tags",
    width: 180,
    render: (row) => {
      const tags = row.tags;
      if (!tags || (typeof tags === "object" && Object.keys(tags).length === 0)) {
        return h("span", { style: "color: var(--n-text-color-3)" }, "--");
      }
      const entries = typeof tags === "object" ? Object.entries(tags) : [];
      return h(NSpace, { size: 4 }, () =>
        entries.slice(0, 3).map(([k, v]) => h(NTag, { size: "small", type: "info" }, () => `${k}=${v}`)),
      );
    },
  },
  createActionColumn<any>(
    [{ key: "view", icon: "carbon:magnify", label: t("monitoring.database.shared.detail") }],
    (key, row) => {
      if (key === "view") router.push({ name: "DbInventoryDetail", params: { id: row.id } });
    },
  ),
]);

const instanceRows = computed(() =>
  store.instances.map((inst) => ({
    ...inst,
    key: inst.id,
    database_name: (inst as any).databaseName ?? (inst as any).connectionConfig?.databaseName ?? '-',
    host_port: `${inst.host}:${inst.port}`,
    last_seen_at: inst.lastSeenAt,
    tags: Array.isArray(inst.tags)
      ? Object.fromEntries(inst.tags.map((t: any) => [t.key, t.value]))
      : (inst.tags ?? {}),
  })),
);

function handleRowClick(row: Record<string, unknown>) {
  router.push({
    name: "DbInventoryDetail",
    params: { id: row.id as string },
  });
}

function onInstanceCreated() {
  showRegisterModal.value = false;
  store.fetchInstances();
  store.fetchOverview();
}

onMounted(async () => {
  await store.fetchInstances();
  if (store.instances.length > 0) {
    store.fetchOverview();
  }
});

onTimeRangeChange(() => {
  store.fetchOverview();
  if (store.instances.length > 0) {
    const { from, to } = store.getTimeRangeDates();
    store.fetchMetrics(store.instances[0].id, { from, to, step: store.step });
  }
});
</script>

<template>
  <div class="page">
    <div
      v-if="store.loadingInstances"
      class="text-center py-16"
    >
      <NSpin size="large" />
      <p class="text-sm text-gray-400 mt-4">
        {{ t('monitoring.database.postgresql.overview.loadingInstances') }}
      </p>
    </div>
    <DbEmptyState
      v-else-if="store.instances.length === 0"
      icon="carbon:data-base"
      :title="t('monitoring.database.postgresql.overview.emptyTitle')"
      :subtitle="t('monitoring.database.postgresql.overview.emptySubtitle')"
      :action-label="t('monitoring.database.shared.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <template v-else>
      <TfoPageHeader
        :title="t('monitoring.database.postgresql.overview.title')"
        icon="data-base"
        :subtitle="t('monitoring.database.postgresql.overview.subtitle')"
      >
        <template #actions>
          <NButton
            type="primary"
            @click="showRegisterModal = true"
          >
            <template #icon>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t('monitoring.database.postgresql.overview.registerInstance') }}
          </NButton>
        </template>
      </TfoPageHeader>

      <!-- REQ1: Stat panels (full-size) — FIRST content after header; always
           rendered so the row is never blank (values fall back to '--'). -->
      <InstanceStatPanels :value-map="statValueMap" />

      <!-- REQ2: Standard TFO filter — right after the stat panels -->
      <DbInstanceFilter engine-type="postgresql" />

      <!-- REQ5: Instances — standard TfoDataTable (two-line headers + action column) -->
      <TfoDataTable
        :title="t('monitoring.database.shared.instances')"
        icon="carbon:data-base"
        :columns="instanceColumns"
        :data="instanceRows"
        :row-key="(row: any) => row.id"
        :scroll-x="1530"
        searchable
        :search-placeholder="t('monitoring.database.shared.instances')"
        exportable
        export-filename="postgresql-instances"
        show-count
        :count-label="t('monitoring.database.shared.instancesLower')"
        @row-click="(row: any) => handleRowClick(row)"
      />

      <!-- REQ3: Fleet Health section — 2 columns (health + by-environment) -->
      <TfoSectionCard
        :title="t('monitoring.database.shared.fleetHealth')"
        icon="carbon:health-cross"
        v-model:collapsed="collapsedFleet"
      >
        <div class="grid grid--2">
          <TfoHealthDonut
            :title="t('monitoring.database.shared.fleetHealth')"
            icon="carbon:health-cross"
            :segments="healthSegments"
            :loading="store.loadingInstances"
            :total-label="t('monitoring.database.shared.instances')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.postgresql.overview.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="store.loadingInstances"
            :total-label="t('monitoring.database.shared.instances')"
          />
        </div>
      </TfoSectionCard>

      <!-- Charts: rendered via DbMetricsRenderer (TfoRegistryGraph) — identical
           to the /data-platform/database/inventory/:id Metrics tab. Every graph
           is the proper TFO registry chart component, grouped into named
           TfoSectionCards (4 charts each) with colorful count badges. -->
      <DbMetricsRenderer
        :instance-id="firstInstanceId"
        db-type="postgresql"
      />

      <RegisterInstanceModal
        v-if="showRegisterModal"
        @close="showRegisterModal = false"
        @created="onInstanceCreated"
      />
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/postgresql/PostgreSQLOverview.scss"></style>

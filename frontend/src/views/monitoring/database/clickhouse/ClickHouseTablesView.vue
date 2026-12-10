<script setup lang="ts">
import { ref, computed, onMounted, h } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { TfoPageHeader, TfoIcon, TfoSelect } from '@/platform'
import {
  NButton,
  NSpace,
  NTag,
  NSpin,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { useDbClickhouseStore } from "@/store/db-monitoring-clickhouse";
import type { TableHealthInfo } from "@/types/db-monitoring-clickhouse";
import { SubViewHeader } from "./components";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const store = useDbClickhouseStore();

const instanceId = computed(() => route.params.id as string);

function goBack() {
  router.push(`/db-monitoring/clickhouse/instances/${instanceId.value}`);
}
const dbFilter = ref<string | null>(null);
const healthFilter = ref<string | null>(null);

type TableColumn = DataTableColumns<TableHealthInfo>[number] & { subtitle?: string };

const healthColor = (h: string) => {
  if (h === "healthy") return "success";
  if (h === "warning") return "warning";
  if (h === "critical") return "error";
  return "default";
};

const columns = computed<TableColumn[]>(() => [
  { title: t('monitoring.database.shared.database'), subtitle: t('monitoring.database.clickhouse.colSub.database'), key: "database", minWidth: 200, sorter: true },
  { title: t('monitoring.database.shared.table'), subtitle: t('monitoring.database.clickhouse.colSub.table'), key: "table", width: 180, sorter: true },
  { title: t('monitoring.database.clickhouse.tables.columns.engine'), subtitle: t('monitoring.database.clickhouse.colSub.engine'), key: "engine", width: 120 },
  { title: t('monitoring.database.clickhouse.tables.columns.parts'), subtitle: t('monitoring.database.clickhouse.colSub.parts'), key: "active_parts_count", sorter: true, width: 110 },
  {
    title: t('monitoring.database.clickhouse.tables.columns.rows'),
    subtitle: t('monitoring.database.clickhouse.colSub.rows'),
    key: "total_rows",
    sorter: true,
    width: 120,
    render: (row) => row.total_rows.toLocaleString(),
  },
  {
    title: t('monitoring.database.clickhouse.storage.columns.compressed'),
    subtitle: t('monitoring.database.clickhouse.colSub.compressed'),
    key: "compressed_bytes",
    sorter: true,
    width: 110,
    render: (row) =>
      `${(row.compressed_bytes / 1024 / 1024 / 1024).toFixed(2)} GB`,
  },
  {
    title: t('monitoring.database.clickhouse.storage.columns.uncompressed'),
    subtitle: t('monitoring.database.clickhouse.colSub.uncompressed'),
    key: "uncompressed_bytes",
    sorter: true,
    width: 120,
    render: (row) =>
      `${(row.uncompressed_bytes / 1024 / 1024 / 1024).toFixed(2)} GB`,
  },
  {
    title: t('monitoring.database.clickhouse.storage.columns.ratio'),
    subtitle: t('monitoring.database.clickhouse.colSub.ratio'),
    key: "compression_ratio",
    sorter: true,
    width: 110,
    render: (row) => row.compression_ratio.toFixed(1) + "x",
  },
  { title: t('monitoring.database.clickhouse.tables.columns.partitions'), subtitle: t('monitoring.database.clickhouse.colSub.partitions'), key: "partition_count", width: 120 },
  {
    title: t('monitoring.database.clickhouse.replication.columns.merges'),
    subtitle: t('monitoring.database.clickhouse.colSub.merges'),
    key: "active_merges",
    width: 120,
    render: (row) =>
      h(
        NTag,
        { type: row.active_merges > 0 ? "info" : "default", size: "small" },
        () => String(row.active_merges),
      ),
  },
  {
    title: t('monitoring.database.clickhouse.tables.columns.mutations'),
    subtitle: t('monitoring.database.clickhouse.colSub.mutations'),
    key: "pending_mutations",
    width: 120,
    render: (row) =>
      h(
        NTag,
        {
          type: row.pending_mutations > 0 ? "warning" : "default",
          size: "small",
        },
        () => String(row.pending_mutations),
      ),
  },
  {
    title: t('monitoring.database.clickhouse.replication.columns.health'),
    subtitle: t('monitoring.database.clickhouse.colSub.health'),
    key: "health",
    width: 120,
    render: (row) =>
      h(
        NTag,
        { type: healthColor(row.health), size: "small" },
        () => row.health,
      ),
  },
]);

const filteredTables = computed(() => {
  let tables = store.tables?.tables ?? [];
  if (dbFilter.value)
    tables = tables.filter((t) => t.database === dbFilter.value);
  if (healthFilter.value)
    tables = tables.filter((t) => t.health === healthFilter.value);
  return tables;
});

const allTables = computed(() => store.tables?.tables ?? []);
const totalTables = computed(() => allTables.value.length);
const totalRows = computed(() =>
  allTables.value.reduce((sum, tbl) => sum + (tbl.total_rows ?? 0), 0),
);
const healthyTables = computed(
  () => allTables.value.filter((tbl) => tbl.health === "healthy").length,
);
const criticalTables = computed(
  () => allTables.value.filter((tbl) => tbl.health === "critical").length,
);

const dbOptions = computed(() => {
  const dbs = [...new Set((store.tables?.tables ?? []).map((t) => t.database))];
  return dbs.map((d) => ({ label: d, value: d }));
});

const healthOptions = computed(() => [
  { label: t('monitoring.database.shared.all'), value: "" },
  { label: t('monitoring.database.shared.status.healthy'), value: "healthy" },
  { label: t('monitoring.database.shared.status.warning'), value: "warning" },
  { label: t('monitoring.database.shared.status.critical'), value: "critical" },
]);

onMounted(async () => {
  await store.fetchTables(instanceId.value);
});
</script>

<template>
  <div class="p-4 space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.clickhouse.tablesPage.title')"
      :subtitle="t('monitoring.database.clickhouse.tablesPage.subtitle')"
      icon="carbon:catalog"
    />

    <SubViewHeader
      :title="t('monitoring.database.clickhouse.tables.title')"
      icon="carbon:table"
      @back="goBack"
    >
      <template #actions>
        <NSpace>
          <TfoSelect
            v-model:value="dbFilter"
            :options="dbOptions"
            :placeholder="t('monitoring.database.shared.database')"
            clearable
            style="width: 150px"
          />
          <TfoSelect
            v-model:value="healthFilter"
            :options="healthOptions"
            :placeholder="t('monitoring.database.clickhouse.replication.columns.health')"
            clearable
            style="width: 120px"
          />
          <NButton
            :loading="store.loadingTables"
            @click="store.fetchTables(instanceId)"
          >
            <template #icon>
              <TfoIcon icon="carbon:renew" />
            </template>
          </NButton>
        </NSpace>
      </template>
    </SubViewHeader>

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.clickhouse.tables.stats.totalTables')"
        :value="totalTables"
        icon="carbon:table"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.clickhouse.tables.stats.totalRows')"
        :value="totalRows.toLocaleString()"
        icon="carbon:data-table"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.healthy')"
        :value="healthyTables"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.critical')"
        :value="criticalTables"
        icon="carbon:warning-alt"
        accent="error"
      />
    </div>

    <NSpin
      v-if="store.loadingTables"
      size="large"
      class="flex justify-center py-20"
    />

    <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="clickhouse-click-house-tables-view"
      v-else
      :title="t('monitoring.database.clickhouse.tables.title')"
      icon="carbon:table"
      :columns="columns"
      :scroll-x="1550"
      :data="filteredTables"
      :row-key="(row: TableHealthInfo) => `${row.database}.${row.table}`"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/clickhouse/ClickHouseTablesView.scss"></style>


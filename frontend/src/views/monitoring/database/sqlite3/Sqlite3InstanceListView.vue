<script setup lang="ts">
import { ref, computed, onMounted, h } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { TfoPageHeader, TfoIcon, TfoStatCard, timeCell } from '@/platform'
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { NSpace, NTag, NButton, NInput } from "naive-ui";
import { useDbSqlite3Store } from "@/store/db-monitoring-sqlite3";
import { QANCheckDrawer } from "@/components/db-monitoring";
import type { DataTableColumns } from "naive-ui";

const router = useRouter();
const { t } = useI18n();
const store = useDbSqlite3Store();
const searchQuery = ref("");
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

const statCounts = computed(() => {
  const list = store.databases;
  return {
    total: list.length,
    healthy: list.filter((d: any) => d.status === 'healthy').length,
    warning: list.filter((d: any) => d.status === 'warning').length,
    critical: list.filter((d: any) => d.status === 'critical').length,
  };
});

const columns = computed<DataTableColumns>(() => [
  { title: t('monitoring.database.shared.columns.name'), subtitle: t('monitoring.database.shared.subInstanceName'), key: "name", minWidth: 220, sorter: "default" },
  { title: t('monitoring.database.shared.columns.filePath'), subtitle: t('monitoring.database.sqlite3.subFilePath'), key: "filePath", width: 300, ellipsis: { tooltip: true } },
  {
    title: t('monitoring.database.shared.columns.size'),
    subtitle: t('monitoring.database.sqlite3.subFileSize'),
    key: "fileSize",
    width: 110,
    sorter: (a: any, b: any) => a.fileSize - b.fileSize,
    render: (row: any) => formatBytes(row.fileSize),
  },
  {
    title: t('monitoring.database.shared.columns.journalMode'),
    subtitle: t('monitoring.database.sqlite3.subJournalMode'),
    key: "journalMode",
    width: 130,
    render: (row: any) => h(NTag, { size: "small" }, { default: () => row.journalMode?.toUpperCase() }),
  },
  {
    title: t('monitoring.database.shared.columns.utilization'),
    subtitle: t('monitoring.database.sqlite3.subUtilization'),
    key: "utilizationPct",
    width: 120,
    render: (row: any) => `${row.utilizationPct}%`,
  },
  {
    title: t('monitoring.database.shared.columns.status'),
    subtitle: t('monitoring.database.shared.subHealthState'),
    key: "status",
    width: 120,
    render: (row: any) => {
      const type = row.status === "healthy" ? "success" : row.status === "warning" ? "warning" : row.status === "critical" ? "error" : "default";
      return h(NTag, { type, size: "small" }, { default: () => row.status });
    },
  },
  {
    title: t('monitoring.database.shared.columns.lastSeen'),
    subtitle: t('monitoring.database.shared.subLastSeen'),
    key: "lastSeenAt",
    width: 160,
    render: (row: any) => row.lastSeenAt ? timeCell(row.lastSeenAt) : t('monitoring.database.shared.never'),
  },
  {
    title: t('monitoring.database.shared.actions'),
    subtitle: t('monitoring.database.shared.subActions'),
    key: "actions",
    width: 90,
    render: (row: any) =>
      h(TfoTableActions, {
        actions: [
          { key: "qan", icon: "carbon:analytics", label: t('monitoring.database.shared.qan') },
          { key: "view", icon: "carbon:magnify", label: t('monitoring.database.shared.view') },
        ],
        onAction: (key: string) => {
          switch (key) {
            case "qan":
              qanDrawerInstance.value = row;
              qanDrawerShow.value = true;
              break;
            case "view":
              router.push(`/db-monitoring/sqlite3/instances/${row.id}`);
              break;
          }
        },
      }),
  },
]);

onMounted(async () => {
  await store.fetchDatabases();
});
</script>

<template>
  <div class="p-4 space-y-4 table-content">
    <TfoPageHeader
      :title="t('monitoring.database.sqlite3.instancesPage.title')"
      :subtitle="t('monitoring.database.sqlite3.instancesPage.subtitle')"
      icon="carbon:data-base"
    />

    <NSpace
      justify="space-between"
      align="center"
    >
      <h2 class="text-xl font-semibold">
        {{ t('monitoring.database.sqlite3.databasesTitle') }}
      </h2>
      <NSpace>
        <NInput
          v-model:value="searchQuery"
          :placeholder="t('common.searchPlaceholder')"
          clearable
          style="width: 240px"
        />
        <NButton
          type="primary"
          @click="router.push('/db-monitoring/sqlite3')"
        >
          <template #icon>
            <TfoIcon icon="carbon:arrow-left" />
          </template>
          {{ t('monitoring.database.sqlite3.overview') }}
        </NButton>
      </NSpace>
    </NSpace>

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.shared.total')"
        :value="statCounts.total ?? 0"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.healthy')"
        :value="statCounts.healthy ?? 0"
        icon="carbon:checkmark-filled"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.warning')"
        :value="statCounts.warning ?? 0"
        icon="carbon:warning-filled"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.critical')"
        :value="statCounts.critical ?? 0"
        icon="carbon:close-filled"
        accent="error"
      />
    </div>

    <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="sqlite3-sqlite3-instance-list-view"
      :title="t('monitoring.database.sqlite3.databasesTitle')"
      icon="carbon:data-base"
      :columns="columns"
      :data="store.databases.filter((d: any) => !searchQuery || d.name.toLowerCase().includes(searchQuery.toLowerCase()))"
      :loading="store.loadingDatabases"
      :scroll-x="1240"
      clickable
      @row-click="(row: any) => router.push(`/db-monitoring/sqlite3/instances/${row.id}`)"
    />
    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/sqlite3/Sqlite3InstanceListView.scss"></style>


<template>
  <div class="db-monitoring-mssql-instances table-content">
    <TfoPageHeader
      :title="t('monitoring.database.mssql.instancesPage.title')"
      :subtitle="t('monitoring.database.mssql.instancesPage.subtitle')"
      icon="carbon:data-base"
    />

    <n-page-header
      :title="t('monitoring.database.mssql.instancesTitle')"
      @back="router.push('/db-monitoring/mssql')"
    >
      <template #extra>
        <n-space>
          <TfoTextInput
            v-model:value="searchQuery"
            :placeholder="t('monitoring.database.mssql.searchInstances')"
            clearable
            style="width: 250px"
          />
          <TfoSelect
            v-model:value="statusFilter"
            :options="statusOptions"
            :placeholder="t('monitoring.database.mssql.filterStatus')"
            clearable
            style="width: 150px"
          />
        </n-space>
      </template>
    </n-page-header>

    <div
      class="grid grid--stats"
      style="margin-top: 16px"
    >
      <TfoStatCard
        :label="t('monitoring.database.shared.total')"
        :value="statCounts.total ?? 0"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.online')"
        :value="statCounts.online ?? 0"
        icon="carbon:checkmark-filled"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.degraded')"
        :value="statCounts.degraded ?? 0"
        icon="carbon:warning-filled"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.offline')"
        :value="statCounts.offline ?? 0"
        icon="carbon:close-filled"
        accent="error"
      />
    </div>

    <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="mssql-mssql-instance-list-view"
      :title="t('monitoring.database.mssql.instancesTitle')"
      icon="carbon:data-base"
      style="margin-top: 16px"
      :columns="columns"
      :data="filteredInstances"
      :loading="store.loading"
      :scroll-x="1230"
      :row-key="(row: any) => row.id"
    />
    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, h } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { NTag, NSpace } from "naive-ui";
import { useDbMssqlStore } from "@/store/db-monitoring-mssql";
import { QANCheckDrawer } from "@/components/db-monitoring";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoPageHeader, TfoTextInput, TfoSelect, TfoStatCard, timeCell } from "@/platform";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";

const store = useDbMssqlStore();
const router = useRouter();
const { t } = useI18n();
const searchQuery = ref("");
const statusFilter = ref<string | null>(null);
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

const statusOptions = computed(() => [
  { label: t("monitoring.database.shared.online"), value: "online" },
  { label: t("monitoring.database.shared.offline"), value: "offline" },
  { label: t("monitoring.database.shared.degraded"), value: "degraded" },
  { label: t("monitoring.database.mssql.statusUnknown"), value: "unknown" },
]);

const statCounts = computed(() => {
  const list = store.instances;
  return {
    total: list.length,
    online: list.filter((i: any) => i.status === 'online' || i.status === 'healthy').length,
    degraded: list.filter((i: any) => i.status === 'degraded').length,
    offline: list.filter((i: any) => i.status === 'offline' || i.status === 'unreachable').length,
  };
});

const statusColorMap: Record<string, 'success' | 'error' | 'warning' | 'default'> = {
  online: "success",
  offline: "error",
  degraded: "warning",
  unknown: "default",
};

const columns = computed(() => [
  { title: t("monitoring.database.shared.name"), subtitle: t("monitoring.database.shared.subInstanceName"), key: "name", minWidth: 220, sorter: true },
  { title: t("monitoring.database.shared.host"), subtitle: t("monitoring.database.shared.subHostAddress"), key: "host", width: 160, sorter: true },
  { title: t("monitoring.database.shared.port"), subtitle: t("monitoring.database.shared.subPort"), key: "port", width: 110, sorter: true },
  { title: t("monitoring.database.shared.instance"), subtitle: t("monitoring.database.mssql.subInstanceName"), key: "instanceName", width: 150 },
  { title: t("monitoring.database.mssql.edition"), subtitle: t("monitoring.database.mssql.subEdition"), key: "edition", width: 180, ellipsis: { tooltip: true } },
  {
    title: t("monitoring.database.shared.status"),
    subtitle: t("monitoring.database.shared.subHealthState"),
    key: "status",
    width: 120,
    render(row: any) {
      return h(NTag, { type: statusColorMap[row.status] || "default", size: "small" }, { default: () => row.status });
    },
  },
  { title: t("monitoring.database.shared.lastSeenLabel"), subtitle: t("monitoring.database.shared.subLastSeen"), key: "lastSeenAt", width: 180, render(row: any) { return row.lastSeenAt ? timeCell(row.lastSeenAt) : t("monitoring.database.shared.never"); } },
  {
    title: t("monitoring.database.shared.actions"),
    subtitle: t("monitoring.database.shared.subActions"),
    key: "actions",
    width: 110,
    render(row: any) {
      return h(TfoTableActions, {
        actions: [
          { key: "qan", icon: "carbon:analytics", label: t("monitoring.database.mssql.qan") },
          { key: "view", icon: "carbon:magnify", label: t("monitoring.database.shared.view") },
        ],
        onAction: (key: string) => {
          switch (key) {
            case "qan":
              qanDrawerInstance.value = row;
              qanDrawerShow.value = true;
              break;
            case "view":
              router.push(`/db-monitoring/mssql/instances/${row.id}`);
              break;
          }
        },
      });
    },
  },
]);

const filteredInstances = computed(() => {
  let list = store.instances;
  if (statusFilter.value) {
    list = list.filter((i: any) => i.status === statusFilter.value);
  }
  if (searchQuery.value) {
    const q = searchQuery.value.toLowerCase();
    list = list.filter((i: any) =>
      i.name?.toLowerCase().includes(q) ||
      i.host?.toLowerCase().includes(q) ||
      i.edition?.toLowerCase().includes(q)
    );
  }
  return list;
});

onMounted(() => store.fetchInstances());
</script>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mssql/MssqlInstanceListView.scss"></style>


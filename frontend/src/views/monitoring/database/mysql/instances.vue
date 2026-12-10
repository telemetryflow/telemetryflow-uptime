<script setup lang="ts">
import { ref, onMounted, computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import {
  NButton,
  NSpace,
  NTag,
  NInput,
  NSelect,
  useMessage,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { TfoIcon, TfoPageHeader, TfoSelect, TfoTextInput, TfoStatCard, timeCell } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue'
import { useDbMysqlStore } from "@/store/db-monitoring-mysql";
import type { DatabaseInstance } from "@/types/db-monitoring-mysql";
import { QANCheckDrawer } from "@/components/db-monitoring";

const { t } = useI18n();
const router = useRouter();
const message = useMessage();
const store = useDbMysqlStore();
const search = ref("");
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

const statusOptions = computed(() => [
  { label: t("monitoring.database.shared.all"), value: "" },
  { label: t("monitoring.database.shared.online"), value: "online" },
  { label: t("monitoring.database.shared.offline"), value: "offline" },
  { label: t("monitoring.database.shared.degraded"), value: "degraded" },
]);
const filterStatus = ref("");

const totalCount = computed(() => store.instances?.length ?? 0);
const onlineCount = computed(() => store.instances?.filter((i: any) => i.status === 'online').length ?? 0);
const degradedCount = computed(() => store.instances?.filter((i: any) => i.status === 'degraded').length ?? 0);
const offlineCount = computed(() => store.instances?.filter((i: any) => i.status === 'offline').length ?? 0);

const typeOptions = computed(() => [
  { label: t("monitoring.database.shared.all"), value: "" },
  { label: "MySQL", value: "mysql" },
  { label: "MariaDB", value: "mariadb" },
  { label: "Percona", value: "percona" },
]);
const filterType = ref("");

const columns = computed<DataTableColumns<DatabaseInstance>>(() => [
  { title: t("monitoring.database.shared.name"), subtitle: t('monitoring.database.shared.col.nameSub'), key: "name", minWidth: 220, sorter: true },
  {
    title: t("monitoring.database.shared.type"),
    subtitle: t('monitoring.database.shared.col.typeSub'),
    key: "type",
    width: 110,
    render: (row) => h(NTag, { size: "small", type: "info" }, () => row.type),
  },
  {
    title: t("monitoring.database.shared.hostPort"),
    subtitle: t('monitoring.database.shared.col.hostSub'),
    key: "host",
    width: 220,
    render: (row) => `${row.host}:${row.port}`,
  },
  { title: t("monitoring.database.shared.version"), subtitle: t('monitoring.database.shared.col.versionSub'), key: "version", width: 150 },
  {
    title: t("monitoring.database.shared.status"),
    subtitle: t('monitoring.database.shared.col.statusSub'),
    key: "status",
    width: 120,
    render: (row) =>
      h(
        NTag,
        {
          size: "small",
          type:
            row.status === "online"
              ? "success"
              : row.status === "degraded"
                ? "warning"
                : "error",
        },
        () => row.status,
      ),
  },
  {
    title: t("monitoring.database.shared.lastSeen"),
    subtitle: t('monitoring.database.shared.col.lastSeenSub'),
    key: "lastSeenAt",
    width: 160,
    render: (row) =>
      row.lastSeenAt ? timeCell(row.lastSeenAt) : t("monitoring.database.shared.never"),
  },
  {
    title: t('monitoring.database.shared.actions'),
    subtitle: t('monitoring.database.shared.col.actionsSub'),
    key: "actions",
    width: 110,
    render: (row) =>
      h(TfoTableActions, {
        actions: [
          { key: "qan", icon: "carbon:analytics", label: t("monitoring.database.mysql.overview.qan") },
          { key: "view", icon: "carbon:magnify", label: t("monitoring.database.shared.view") },
        ],
        onAction: (key: string) => {
          switch (key) {
            case "qan":
              qanDrawerInstance.value = row;
              qanDrawerShow.value = true;
              break;
            case "view":
              router.push({
                name: "DbInventoryDetail",
                params: { id: row.id },
              });
              break;
          }
        },
      }),
  },
]);

onMounted(() => store.loadInstances());

function handleSearch() {
  store.loadInstances({
    search: search.value,
    status: filterStatus.value,
    type: filterType.value,
  });
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.database.mysql.instances.title')"
      icon="data-base"
    >
      <template #actions>
        <n-button
          type="primary"
          @click="message.info(t('monitoring.database.mysql.instances.registrationSoon'))"
        >
          <template #icon>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('monitoring.database.mysql.instances.registerInstance') }}
        </n-button>
      </template>
    </TfoPageHeader>

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.shared.totalInstances')"
        :value="String(totalCount)"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.online')"
        :value="String(onlineCount)"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.degraded')"
        :value="String(degradedCount)"
        icon="carbon:warning"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.offline')"
        :value="String(offlineCount)"
        icon="carbon:close-outline"
        accent="error"
      />
    </div>

    <n-space
      :size="12"
      style="margin-bottom: 16px"
    >
      <TfoTextInput
        v-model:value="search"
        :placeholder="t('monitoring.database.mysql.instances.searchPlaceholder')"
        style="width: 300px"
        clearable
        @keyup.enter="handleSearch"
      />
      <TfoSelect
        v-model:value="filterStatus"
        :options="statusOptions"
        style="width: 140px"
        @update:value="handleSearch"
      />
      <TfoSelect
        v-model:value="filterType"
        :options="typeOptions"
        style="width: 140px"
        @update:value="handleSearch"
      />
    </n-space>

    <div class="table-content">
      <TfoDataTable
        show-count
        :count-label="t('monitoring.database.shared.records')"
        exportable
        :export-filename="'mysql-instances'"
        :scroll-x="1090"
        :columns="columns"
        :data="store.instances"
        :loading="store.loading"
      />
    </div>

    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mysql/instances.scss"></style>

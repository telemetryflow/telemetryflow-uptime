<script setup lang="ts">
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import { ref, watch, onMounted, computed, h } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NSpace,
  NSpin,
  NSelect,
  NButton,
  useMessage,
} from 'naive-ui'
import { TfoIcon, TfoSelect } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue'
import { mariaDBMonitoringApi } from "@/api/db-monitoring-mariadb";
import type { UserStats, UserStatsRow } from "@/types/db-monitoring-mariadb";

interface Props {
  instanceId: string;
  timeRange?: { from: Date; to: Date };
  refreshKey?: number;
}

const props = defineProps<Props>();
const { t } = useI18n();
const message = useMessage();

const loading = ref(false);
const userStats = ref<UserStats | null>(null);

const sortByOptions = computed(() => [
  { label: t("monitoring.database.mysql.userStats.sortCpuTime"), value: "cpu_time" },
  { label: t("monitoring.database.mysql.userStats.sortRowsRead"), value: "rows_read" },
  { label: t("monitoring.database.mysql.userStats.sortRowsWritten"), value: "rows_written" },
  { label: t("monitoring.database.mysql.userStats.sortTotalConnections"), value: "total_connections" },
  { label: t("monitoring.database.mysql.userStats.sortBusyTime"), value: "busy_time" },
  { label: t("monitoring.database.mysql.userStats.sortSelectCommands"), value: "select_commands" },
  { label: t("monitoring.database.mysql.userStats.sortUpdateCommands"), value: "update_commands" },
]);

const sortOrderOptions = computed(() => [
  { label: t("monitoring.database.mysql.userStats.descending"), value: "DESC" },
  { label: t("monitoring.database.mysql.userStats.ascending"), value: "ASC" },
]);

const selectedSortBy = ref("cpu_time");
const selectedOrder = ref<"ASC" | "DESC">("DESC");
const currentPage = ref(1);
const pageSize = ref(10);

const columns = computed(() => [
  {
    key: "user",
    title: t("monitoring.database.mysql.userStats.username"),
    minWidth: 220,
    fixed: "left" as const,
    render: (row: UserStatsRow) => {
      return h("div", { class: "flex items-center gap-2" }, [
        h(TfoIcon, { icon: 'carbon:user', color: 'var(--color-info)', size: 16 }),
        h("span", { class: "font-mono font-semibold" }, row.user),
      ]);
    },
  },
  {
    key: "totalConnections",
    title: t("monitoring.database.mysql.userStats.sortTotalConnections"),
    width: 130,
    render: (row: UserStatsRow) => {
      return h(
        "div",
        { class: "text-right" },
        row.totalConnections.toLocaleString(),
      );
    },
  },
  {
    key: "concurrentConnections",
    title: t("monitoring.database.mysql.userStats.current"),
    width: 130,
    render: (row: UserStatsRow) => {
      return h("div", { class: "text-center" }, row.concurrentConnections);
    },
  },
  {
    key: "cpuTime",
    title: t("monitoring.database.mysql.userStats.cpuTimeS"),
    width: 130,
    render: (row: UserStatsRow) => {
      return h("div", { class: "text-right" }, row.cpuTime.toFixed(1));
    },
  },
  {
    key: "rowsRead",
    title: t("monitoring.database.mysql.userStats.sortRowsRead"),
    width: 130,
    render: (row: UserStatsRow) => {
      return h("div", { class: "text-right" }, row.rowsRead.toLocaleString());
    },
  },
  {
    key: "rowsWritten",
    title: t("monitoring.database.mysql.userStats.sortRowsWritten"),
    width: 130,
    render: (row: UserStatsRow) => {
      return h(
        "div",
        { class: "text-right" },
        row.rowsWritten.toLocaleString(),
      );
    },
  },
  {
    key: "busyTime",
    title: t("monitoring.database.mysql.userStats.busyTimeS"),
    width: 130,
    render: (row: UserStatsRow) => {
      return h("div", { class: "text-right" }, row.busyTime.toFixed(1));
    },
  },
  {
    key: "selectCommands",
    title: t("monitoring.database.mysql.userStats.selectCommands"),
    width: 130,
    render: (row: UserStatsRow) => {
      return h(
        "div",
        { class: "text-right" },
        row.selectCommands.toLocaleString(),
      );
    },
  },
  {
    key: "updateCommands",
    title: t("monitoring.database.mysql.userStats.updateCommands"),
    width: 130,
    render: (row: UserStatsRow) => {
      return h(
        "div",
        { class: "text-right" },
        row.updateCommands.toLocaleString(),
      );
    },
  },
  {
    key: "actions",
    title: "",
    width: 110,
    fixed: "right" as const,
    render: (row: UserStatsRow) =>
      h(TfoTableActions, {
        actions: [{ key: "details", icon: "carbon:magnify", label: t("monitoring.database.mysql.userStats.details") }],
        onAction: () => showUserDetails(row),
      }),
  },
]);

async function fetchUserStats() {
  if (!props.instanceId) return;

  loading.value = true;
  try {
    const response = await mariaDBMonitoringApi.getUserStats(props.instanceId, {
      ...(props.timeRange
        ? {
            from: props.timeRange.from.toISOString(),
            to: props.timeRange.to.toISOString(),
          }
        : {}),
      sortBy: selectedSortBy.value,
      order: selectedOrder.value,
      page: currentPage.value,
      pageSize: pageSize.value,
    });
    userStats.value = response;
  } catch (error) {
    console.error("Failed to fetch user statistics:", error);
    message.error(t("monitoring.database.mysql.userStats.loadError"));
  } finally {
    loading.value = false;
  }
}

function showUserDetails(user: UserStatsRow) {
  message.info(t("monitoring.database.mysql.userStats.userDetailsMsg", { user: user.user, data: JSON.stringify(user) }));
}

function refreshData() {
  currentPage.value = 1;
  fetchUserStats();
}

onMounted(() => {
  fetchUserStats();
});

watch(
  () => props.refreshKey,
  () => {
    fetchUserStats();
  },
);

watch([selectedSortBy, selectedOrder], () => {
  currentPage.value = 1;
  fetchUserStats();
});
</script>

<template>
  <TfoCard
    :title="t('monitoring.database.mysql.userStats.title')"
  >
    <template #actions>
      <NSpace>
        <TfoSelect
          v-model:value="selectedSortBy"
          :options="sortByOptions"
          style="width: 150px"
        />
        <TfoSelect
          v-model:value="selectedOrder"
          :options="sortOrderOptions"
          style="width: 120px"
        />
        <NButton
          quaternary
          @click="refreshData"
        >
          <template #icon>
            <TfoIcon icon="carbon:refresh" />
          </template>
        </NButton>
      </NSpace>
    </template>

    <NSpin
      :show="loading"
    >
      <template v-if="userStats && userStats.users.length > 0">
        <div class="table-content">
          <TfoDataTable
        show-count
        :count-label="t('monitoring.database.shared.records')"
        exportable
        :export-filename="'mysql-user-stats'"
            :columns="columns"
            :data="userStats.users"
            :page-size="pageSize"
            :row-key="(row) => row.user"
            :scroll-x="1370"
          />
        </div>

        <div class="mt-4 flex items-center justify-between">
          <div class="text-sm text-gray-500">
            {{ t('monitoring.database.mysql.userStats.showing', {
              from: ((currentPage - 1) * pageSize + 1).toLocaleString(),
              to: Math.min(currentPage * pageSize, userStats.pagination.total).toLocaleString(),
              total: userStats.pagination.total.toLocaleString()
            }) }}
          </div>

          <div class="text-sm text-gray-500">
            {{ t('monitoring.database.mysql.userStats.sortedBy', { sort: selectedSortBy, order: selectedOrder }) }}
          </div>
        </div>

        <!-- Usage Summary -->
        <div class="mt-4 p-3 bg-blue-50 [data-tfo-theme='dark']:bg-blue-900/20 rounded">
          <div class="text-sm text-gray-500 mb-2">
            {{ t('monitoring.database.mysql.userStats.activitySummary') }}
          </div>
          <div class="grid grid-cols-4 gap-4">
            <div>
              <div class="text-xs text-gray-400">
                {{ t('monitoring.database.mysql.userStats.totalUsers') }}
              </div>
              <div class="text-lg font-semibold">
                {{ userStats.pagination.total }}
              </div>
            </div>
            <div>
              <div class="text-xs text-gray-400">
                {{ t('monitoring.database.mysql.userStats.currentConnections') }}
              </div>
              <div class="text-lg font-semibold">
                {{
                  userStats.users
                    .reduce((sum, u) => sum + u.concurrentConnections, 0)
                    .toLocaleString()
                }}
              </div>
            </div>
            <div>
              <div class="text-xs text-gray-400">
                {{ t('monitoring.database.mysql.userStats.totalCpuTime') }}
              </div>
              <div class="text-lg font-semibold">
                {{
                  userStats.users
                    .reduce((sum, u) => sum + u.cpuTime, 0)
                    .toFixed(0)
                }}s
              </div>
            </div>
            <div>
              <div class="text-xs text-gray-400">
                {{ t('monitoring.database.mysql.userStats.totalRowsRead') }}
              </div>
              <div class="text-lg font-semibold">
                {{
                  userStats.users
                    .reduce((sum, u) => sum + u.rowsRead, 0)
                    .toLocaleString()
                }}
              </div>
            </div>
          </div>
        </div>
      </template>

      <div
        v-else-if="userStats && userStats.users.length === 0"
        class="text-center text-gray-400 py-4"
      >
        {{ t('monitoring.database.mysql.userStats.noDataPlugin') }}
      </div>

      <div
        v-else
        class="text-center text-gray-400 py-4"
      >
        {{ t('monitoring.database.mysql.userStats.noData') }}
      </div>
    </NSpin>
  </TfoCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mysql/components/UserStatsTable.scss"></style>


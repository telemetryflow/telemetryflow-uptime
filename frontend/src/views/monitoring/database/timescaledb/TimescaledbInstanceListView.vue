<template>
  <div class="db-monitoring-timescaledb-instances">
    <TfoPageHeader
      :title="t('monitoring.database.timescaledb.instancesPage.title')"
      :subtitle="t('monitoring.database.timescaledb.instancesPage.subtitle')"
      icon="carbon:data-base"
    />

    <n-page-header
      :title="t('monitoring.database.timescaledb.instancesTitle')"
      :subtitle="t('monitoring.database.timescaledb.instancesSubtitle')"
    >
      <template #extra>
        <n-button
          type="primary"
          @click="$router.push('/db-monitoring/timescaledb')"
        >
          {{ t('monitoring.database.timescaledb.backToOverview') }}
        </n-button>
      </template>
    </n-page-header>

    <n-space
      vertical
      :size="16"
      style="margin-top: 16px"
    >
      <!-- Stat Panels -->
      <div class="grid grid--stats">
        <TfoStatCard
          :label="t('monitoring.database.shared.total')"
          :value="store.instances.length ?? 0"
          icon="carbon:data-base"
          accent="primary"
        />
        <TfoStatCard
          :label="t('monitoring.database.shared.healthy')"
          :value="store.healthyCount ?? 0"
          icon="carbon:checkmark-filled"
          accent="success"
        />
        <TfoStatCard
          :label="t('monitoring.database.shared.warning')"
          :value="store.warningCount ?? 0"
          icon="carbon:warning-filled"
          accent="warning"
        />
        <TfoStatCard
          :label="t('monitoring.database.shared.offline')"
          :value="store.offlineCount ?? 0"
          icon="carbon:close-filled"
          accent="error"
        />
      </div>

      <!-- Instance Table -->
      <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'timescaledb-timescaledb-instance-list-view'"
        :title="t('monitoring.database.shared.instances')"
        icon="carbon:data-base"
        :columns="instanceColumns"
        :data="store.instances"
        :loading="store.loading"
        :scroll-x="1350"
        clickable
        @row-click="(row: any) => $router.push(`/db-monitoring/timescaledb/instances/${row.id}`)"
      />
    </n-space>
  </div>
</template>

<script setup lang="ts">
import { onMounted, computed, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { NTag } from 'naive-ui';
import { useDbTimescaledbStore } from '@/store/db-monitoring-timescaledb';
import { TfoPageHeader, TfoIcon, TfoStatCard, timeCell } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';

const { t } = useI18n();
const store = useDbTimescaledbStore();

type TagType = 'success' | 'warning' | 'error' | 'default' | 'info' | 'primary';

const statusColor = (s: string): TagType => {
  if (s === 'healthy') return 'success';
  if (s === 'warning') return 'warning';
  if (s === 'critical' || s === 'offline') return 'error';
  return 'default';
};

const instanceColumns = computed(() => [
  { title: t('monitoring.database.shared.colName'), subtitle: t('monitoring.database.shared.subInstanceName'), key: 'name', minWidth: 220, sorter: true },
  { title: t('monitoring.database.shared.colHost'), subtitle: t('monitoring.database.shared.subHostAddress'), key: 'host', width: 160 },
  { title: t('monitoring.database.shared.colPort'), subtitle: t('monitoring.database.shared.subPort'), key: 'port', width: 110 },
  { title: t('monitoring.database.shared.database'), subtitle: t('monitoring.database.shared.subDatabaseName'), key: 'databaseName', width: 150 },
  { title: t('monitoring.database.timescaledb.colPgVersion'), subtitle: t('monitoring.database.timescaledb.subPgVersion'), key: 'pgVersion', width: 150 },
  { title: t('monitoring.database.timescaledb.colTsdbVersion'), subtitle: t('monitoring.database.timescaledb.subTsdbVersion'), key: 'tsdbVersion', width: 150 },
  {
    title: t('monitoring.database.shared.colStatus'),
    subtitle: t('monitoring.database.shared.subHealthState'),
    key: 'status',
    width: 120,
    render: (row: any) => h(NTag, { type: statusColor(row.status), size: 'small' }, { default: () => row.status }),
    sorter: true,
  },
  { title: t('monitoring.database.timescaledb.colDistributed'), subtitle: t('monitoring.database.timescaledb.subDistributed'), key: 'isDistributed', width: 120, render: (row: any) => h(NTag, { type: row.isDistributed ? 'info' : 'default', size: 'small' }, { default: () => row.isDistributed ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no') }) },
  { title: t('monitoring.database.shared.lastSeenLabel'), subtitle: t('monitoring.database.shared.subLastSeen'), key: 'lastSeenAt', width: 170, render: (row: any) => row.lastSeenAt ? timeCell(row.lastSeenAt) : t('monitoring.database.shared.never') },
]);

onMounted(async () => {
  await store.fetchInstances();
});
</script>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/timescaledb/TimescaledbInstanceListView.scss"></style>

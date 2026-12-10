<script setup lang="ts">
import { ref, computed, onMounted, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { TfoPageHeader, TfoIcon , TfoTextInput, TfoSelect, TfoStatCard, timeCell } from '@/platform'
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import {
  NSpace,
  NTag,
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useDbCockroachdbStore } from '@/store/db-monitoring-cockroachdb';
import { QANCheckDrawer } from '@/components/db-monitoring';
import type { CockroachdbInstance } from '@/types/db-monitoring-cockroachdb';

const { t } = useI18n();
const router = useRouter();
const store = useDbCockroachdbStore();

const search = ref('');
const statusFilter = ref<string[]>([]);
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

const statusColor = (s: string): 'success' | 'warning' | 'error' | 'default' => {
  if (s === 'healthy') return 'success';
  if (s === 'degraded') return 'warning';
  if (s === 'unreachable') return 'error';
  return 'default';
};

const statCounts = computed(() => {
  const list = store.instances;
  return {
    total: list.length,
    healthy: list.filter((i: any) => i.status === 'healthy').length,
    degraded: list.filter((i: any) => i.status === 'degraded').length,
    unreachable: list.filter((i: any) => i.status === 'unreachable').length,
  };
});

const columns = computed<DataTableColumns<CockroachdbInstance>>(() => [
  {
    title: t('monitoring.database.shared.columns.name'),
    subtitle: t('monitoring.database.shared.subInstanceName'),
    key: 'name',
    minWidth: 220,
    sorter: true,
    render: (row) =>
      h(
        'span',
        {
          class: 'cursor-pointer text-blue-400 hover:underline',
          onClick: () =>
            router.push(`/db-monitoring/cockroachdb/instances/${row.id}`),
        },
        row.name,
      ),
  },
  {
    title: t('monitoring.database.shared.columns.host'),
    subtitle: t('monitoring.database.shared.subHostAddress'),
    key: 'host',
    width: 160,
    render: (row) => `${row.host}:${row.sqlPort}`,
  },
  {
    title: t('monitoring.database.cockroachdb.columns.clusterId'),
    subtitle: t('monitoring.database.cockroachdb.subCluster'),
    key: 'clusterId',
    width: 130,
    render: (row) =>
      row.clusterId
        ? h(NTag, { size: 'small' }, () => row.clusterId)
        : '-',
  },
  {
    title: t('monitoring.database.shared.columns.version'),
    subtitle: t('monitoring.database.cockroachdb.subVersion'),
    key: 'version',
    width: 150,
    render: (row) => row.version ?? '-',
  },
  {
    title: t('monitoring.database.shared.columns.status'),
    subtitle: t('monitoring.database.shared.subHealthState'),
    key: 'status',
    width: 120,
    render: (row) =>
      h(NTag, { type: statusColor(row.status), size: 'small' }, () => row.status),
  },
  {
    title: t('monitoring.database.shared.columns.lastSeen'),
    subtitle: t('monitoring.database.shared.subLastSeen'),
    key: 'lastSeenAt',
    width: 160,
    render: (row) =>
      (row.lastSeenAt ? timeCell(row.lastSeenAt) : '-'),
  },
  {
    title: t('monitoring.database.shared.actions'),
    subtitle: t('monitoring.database.shared.subActions'),
    key: 'actions',
    width: 110,
    render: (row) =>
      h(TfoTableActions, {
        actions: [
          { key: 'qan', icon: 'carbon:analytics', label: 'QAN' },
          { key: 'view', icon: 'carbon:magnify', label: t('monitoring.database.shared.view') },
        ],
        onAction: (key: string) => {
          switch (key) {
            case 'qan':
              qanDrawerInstance.value = row;
              qanDrawerShow.value = true;
              break;
            case 'view':
              router.push(`/db-monitoring/cockroachdb/instances/${row.id}`);
              break;
          }
        },
      }),
  },
]);

const statusOptions = computed(() => [
  { label: t('monitoring.database.shared.status.healthy'), value: 'healthy' },
  { label: t('monitoring.database.shared.status.degraded'), value: 'degraded' },
  { label: t('monitoring.database.shared.status.unreachable'), value: 'unreachable' },
  { label: t('monitoring.database.shared.status.unknown'), value: 'unknown' },
]);

const filteredInstances = computed(() => {
  const result = store.instances.filter((i) => {
    if (
      search.value &&
      !i.name.toLowerCase().includes(search.value.toLowerCase()) &&
      !i.host.toLowerCase().includes(search.value.toLowerCase())
    )
      return false;
    if (statusFilter.value.length && !statusFilter.value.includes(i.status))
      return false;
    return true;
  });
  return result;
});

onMounted(async () => {
  await store.fetchInstances();
});
</script>

<template>
  <div class="p-4 space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.cockroachdb.instancesPage.title')"
      :subtitle="t('monitoring.database.cockroachdb.instancesPage.subtitle')"
      icon="carbon:data-base"
    />

    <!-- Stat Panels -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.shared.total')"
        :value="statCounts.total ?? 0"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.healthy')"
        :value="statCounts.healthy ?? 0"
        icon="carbon:checkmark-filled"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.degraded')"
        :value="statCounts.degraded ?? 0"
        icon="carbon:warning-filled"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.unreachable')"
        :value="statCounts.unreachable ?? 0"
        icon="carbon:close-filled"
        accent="error"
      />
    </div>

    <!-- Filter Bar -->
    <TfoCard size="small">
      <NSpace
        justify="space-between"
        align="center"
      >
        <NSpace>
          <TfoTextInput
            v-model:value="search"
            :placeholder="t('monitoring.database.shared.searchInstances')"
            clearable
            style="width: 220px"
          >
            <template #prefix>
              <TfoIcon icon="carbon:search" />
            </template>
          </TfoTextInput>
          <TfoSelect
            v-model:value="statusFilter"
            :options="statusOptions"
            :placeholder="t('monitoring.database.shared.statusLabel')"
            multiple
            clearable
            style="width: 160px"
          />
        </NSpace>
      </NSpace>
    </TfoCard>

    <!-- Data Table -->
    <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'cockroachdb-instance-list-view'"
      :title="t('monitoring.database.cockroachdb.instancesTableTitle')"
      icon="carbon:data-base"
      :columns="columns"
      :data="filteredInstances"
      :loading="store.loading"
      :row-key="(row: CockroachdbInstance) => row.id"
      :scroll-x="1050"
      size="small"
      empty-icon="data-base"
      :empty-title="t('monitoring.database.cockroachdb.noInstancesFound')"
    />
    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/cockroachdb/InstanceListView.scss"></style>


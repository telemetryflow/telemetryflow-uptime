<script setup lang="ts">
import { ref, computed, onMounted, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { TfoPageHeader, TfoIcon, TfoCard, TfoSelect, TfoTextInput } from '@/platform'
import { NButton, NSpace, NTag, useMessage, useDialog } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue';
import { useDbClickhouseStore } from '@/store/db-monitoring-clickhouse';
import type { ClickHouseInstance } from '@/types/db-monitoring-clickhouse';
import InstanceFormModal from './components/InstanceFormModal.vue';
import { QANCheckDrawer } from '@/components/db-monitoring';
import { timeCell } from '@/platform';

const { t } = useI18n();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const store = useDbClickhouseStore();

const search = ref('');
const statusFilter = ref<string[]>([]);
const showAddModal = ref(false);
const editInstance = ref<Partial<{ id: string; name: string; host: string; httpPort: number; nativePort: number; clusterName: string }> & { id?: string } | null>(null);
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

type InstanceColumn = DataTableColumns<ClickHouseInstance>[number] & { subtitle?: string };

const statusColor = (s: string) => {
  if (s === 'healthy') return 'success';
  if (s === 'degraded') return 'warning';
  if (s === 'unreachable') return 'error';
  return 'default';
};

const columns = computed<InstanceColumn[]>(() => [
  {
    title: t('monitoring.database.clickhouse.instances.columns.name'),
    subtitle: t('monitoring.database.clickhouse.colSub.name'),
    key: 'name',
    minWidth: 220,
    sorter: true,
    render: (row) => h('span', {
      class: 'cursor-pointer text-blue-400 hover:underline',
      onClick: () => router.push(`/db-monitoring/clickhouse/instances/${row.id}`),
    }, row.name),
  },
  { title: t('monitoring.database.clickhouse.instances.columns.host'), subtitle: t('monitoring.database.clickhouse.colSub.host'), key: 'host', width: 150, render: (row) => `${row.host}:${row.httpPort}` },
  { title: t('monitoring.database.clickhouse.instances.columns.cluster'), subtitle: t('monitoring.database.clickhouse.colSub.cluster'), key: 'clusterName', width: 130, render: (row) => row.clusterName ? h(NTag, { size: 'small' }, () => row.clusterName) : '-' },
  { title: t('monitoring.database.clickhouse.instances.columns.version'), subtitle: t('monitoring.database.clickhouse.colSub.version'), key: 'version', width: 150 },
  { title: t('monitoring.database.clickhouse.instances.columns.status'), subtitle: t('monitoring.database.clickhouse.colSub.status'), key: 'status', width: 120, render: (row) => h(NTag, { type: statusColor(row.status), size: 'small' }, () => row.status) },
  { title: t('monitoring.database.clickhouse.instances.columns.lastSeen'), subtitle: t('monitoring.database.clickhouse.colSub.lastSeen'), key: 'lastSeenAt', width: 160, render: (row) => row.lastSeenAt ? timeCell(row.lastSeenAt) : '-' },
  {
    title: '',
    key: 'actions',
    width: 110,
    render: (row) => h(TfoTableActions, {
      actions: [
        { key: 'qan', icon: 'carbon:analytics', label: t('monitoring.database.clickhouse.instances.qan') },
        { key: 'view', icon: 'carbon:magnify', label: t('monitoring.database.shared.view') },
      ],
      onAction: (key: string) => {
        switch (key) {
          case 'qan':
            qanDrawerInstance.value = row;
            qanDrawerShow.value = true;
            break;
          case 'view':
            router.push(`/db-monitoring/clickhouse/instances/${row.id}`);
            break;
        }
      },
    }),
  },
]);

const totalInstances = computed(() => store.instances.length);
const healthyInstances = computed(() => store.instances.filter((i) => i.status === 'healthy').length);
const degradedInstances = computed(() => store.instances.filter((i) => i.status === 'degraded').length);
const unreachableInstances = computed(() => store.instances.filter((i) => i.status === 'unreachable').length);

const filteredInstances = computed(() => {
  return store.instances.filter((i) => {
    if (search.value && !i.name.toLowerCase().includes(search.value.toLowerCase()) && !i.host.toLowerCase().includes(search.value.toLowerCase())) return false;
    if (statusFilter.value.length && !statusFilter.value.includes(i.status)) return false;
    return true;
  });
});

const statusOptions = computed(() => [
  { label: t('monitoring.database.shared.status.healthy'), value: 'healthy' },
  { label: t('monitoring.database.shared.status.degraded'), value: 'degraded' },
  { label: t('monitoring.database.shared.status.unreachable'), value: 'unreachable' },
  { label: t('monitoring.database.shared.status.unknown'), value: 'unknown' },
]);

async function onInstanceSaved() {
  showAddModal.value = false;
  editInstance.value = null;
  message.success(t('monitoring.database.clickhouse.instances.savedMsg'));
  await store.fetchInstances();
}

async function handleDelete(id: string) {
  dialog.warning({
    title: t('monitoring.database.clickhouse.instances.deleteTitle'),
    content: t('monitoring.database.clickhouse.instances.deleteContent'),
    positiveText: t('monitoring.database.shared.delete'),
    onPositiveClick: async () => {
      await store.deleteInstance(id);
      message.success(t('monitoring.database.clickhouse.instances.deletedMsg'));
    },
  });
}

onMounted(async () => {
  await store.fetchInstances();
});
</script>

<template>
  <div class="p-4 space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.clickhouse.instancesPage.title')"
      :subtitle="t('monitoring.database.clickhouse.instancesPage.subtitle')"
      icon="carbon:data-base"
    />

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.clickhouse.stats.totalInstances')"
        :value="totalInstances"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.healthy')"
        :value="healthyInstances"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.degraded')"
        :value="degradedInstances"
        icon="carbon:warning"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.unreachable')"
        :value="unreachableInstances"
        icon="carbon:warning-alt"
        accent="error"
      />
    </div>

    <TfoCard>
      <NSpace
        justify="space-between"
        align="center"
      >
        <NSpace>
          <TfoTextInput
            v-model:value="search"
            :placeholder="t('monitoring.database.clickhouse.instances.searchPlaceholder')"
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
            :placeholder="t('monitoring.database.clickhouse.instances.columns.status')"
            multiple
            clearable
            style="width: 160px"
          />
        </NSpace>
        <NButton
          type="primary"
          @click="editInstance = null; showAddModal = true"
        >
          <template #icon>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('monitoring.database.clickhouse.instances.addInstance') }}
        </NButton>
      </NSpace>
    </TfoCard>

    <TfoDataTable
      :title="t('monitoring.database.clickhouse.overview.sections.instances')"
      icon="carbon:data-base"
      :columns="columns"
      :scroll-x="1040"
      :data="filteredInstances"
      :loading="store.loadingInstances"
      :row-key="(row: ClickHouseInstance) => row.id"
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="clickhouse-instances"
    />

    <InstanceFormModal
      v-model:show="showAddModal"
      :initial-value="editInstance ?? undefined"
      :edit-mode="!!editInstance?.id"
      @saved="onInstanceSaved"
    />
    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/clickhouse/ClickHouseInstanceListView.scss"></style>


<script setup lang="ts">
import { ref, computed, onMounted, h } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { TfoPageHeader, TfoIcon, TfoTableActionMenu , TfoTextInput,TfoSelect, TfoStatCard, timeCell} from '@/platform'
import {
  NButton,
  NCard,
  NSpace,
  NTag,
  useMessage,
  useDialog,
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { useDbAwsRdsAuroraStore } from '@/store/db-monitoring-aws-rds-aurora';
import { QANCheckDrawer } from '@/components/db-monitoring';
import type { AuroraCluster } from '@/types/db-monitoring-aws-rds-aurora';

const router = useRouter();
const { t } = useI18n();
const message = useMessage();
const dialog = useDialog();
const store = useDbAwsRdsAuroraStore();

const search = ref('');
const engineFilter = ref('');
const statusFilter = ref('');
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

const engineOptions = computed(() => [
  { label: t('monitoring.database.shared.allEngines'), value: '' },
  { label: 'Aurora MySQL', value: 'aurora-mysql' },
  { label: 'Aurora PostgreSQL', value: 'aurora-postgresql' },
]);

const statusOptions = computed(() => [
  { label: t('monitoring.database.shared.allStatus'), value: '' },
  { label: t('monitoring.database.shared.available'), value: 'available' },
  { label: t('monitoring.database.shared.modifying'), value: 'modifying' },
  { label: t('monitoring.database.shared.failed'), value: 'failed' },
]);

function statusTagType(status: string): 'success' | 'warning' | 'error' | 'default' {
  if (status === 'available') return 'success';
  if (['modifying', 'backing-up', 'upgrading'].includes(status)) return 'warning';
  if (status === 'failed') return 'error';
  return 'default';
}

function engineTagType(engineType: string): 'info' | 'success' {
  return engineType === 'aurora-mysql' ? 'info' : 'success';
}

const totalInstances = computed(() =>
  store.clusters.reduce((sum, c) => sum + (c.instanceCount ?? 0), 0),
);
const serverlessCount = computed(() =>
  store.clusters.filter((c) => c.isServerlessV2).length,
);
const globalCount = computed(() =>
  store.clusters.filter((c) => c.isGlobalDatabase).length,
);

const columns = computed<DataTableColumns<AuroraCluster>>(() => [
  {
    title: t('monitoring.database.awsRdsAurora.list.clusterName'),
    subtitle: t('monitoring.database.awsRdsAurora.list.clusterNameSub'),
    key: 'clusterIdentifier',
    minWidth: 220,
    sorter: true,
    render: (row) => h('span', {
      class: 'cursor-pointer text-blue-400 hover:underline font-medium',
      onClick: () => router.push(`/db-monitoring/aws-rds-aurora/clusters/${row.id}`),
    }, row.clusterIdentifier),
  },
  {
    title: t('monitoring.database.shared.engine'),
    subtitle: t('monitoring.database.awsRdsAurora.list.engineSub'),
    key: 'engineType',
    width: 130,
    sorter: true,
    render: (row) => h(NTag, {
      type: engineTagType(row.engineType),
      size: 'small',
      bordered: false,
    }, () => row.engineType === 'aurora-mysql' ? 'MySQL' : 'PostgreSQL'),
  },
  {
    title: t('monitoring.database.shared.status'),
    subtitle: t('monitoring.database.awsRdsAurora.list.statusSub'),
    key: 'clusterStatus',
    width: 120,
    sorter: true,
    render: (row) => h(NTag, {
      type: statusTagType(row.clusterStatus),
      size: 'small',
    }, () => row.clusterStatus),
  },
  {
    title: t('monitoring.database.shared.instances'),
    subtitle: t('monitoring.database.awsRdsAurora.list.instancesSub'),
    key: 'instanceCount',
    width: 110,
    align: 'center',
    render: (row) => h('span', { class: 'font-medium' }, String(row.instanceCount)),
  },
  {
    title: t('monitoring.database.shared.region'),
    subtitle: t('monitoring.database.awsRdsAurora.list.regionSub'),
    key: 'region',
    width: 120,
    render: (row) => row.availabilityZones[0]?.replace(/[a-z]$/, '') || '--',
  },
  {
    title: t('monitoring.database.shared.serverless'),
    subtitle: t('monitoring.database.awsRdsAurora.list.serverlessSub'),
    key: 'isServerlessV2',
    width: 120,
    align: 'center',
    render: (row) => row.isServerlessV2
      ? h(NTag, { type: 'warning', size: 'small', bordered: false }, () => t('monitoring.database.shared.yes'))
      : h('span', { class: 'text-gray-400' }, t('monitoring.database.shared.no')),
  },
  {
    title: t('monitoring.database.shared.global'),
    subtitle: t('monitoring.database.awsRdsAurora.list.globalSub'),
    key: 'isGlobalDatabase',
    width: 110,
    align: 'center',
    render: (row) => row.isGlobalDatabase
      ? h(NTag, { type: 'info', size: 'small', bordered: false }, () => t('monitoring.database.shared.yes'))
      : h('span', { class: 'text-gray-400' }, t('monitoring.database.shared.no')),
  },
  {
    title: t('monitoring.database.awsRdsAurora.list.lastSync'),
    subtitle: t('monitoring.database.awsRdsAurora.list.lastSyncSub'),
    key: 'lastTopologySyncAt',
    width: 180,
    sorter: true,
    render: (row) => timeCell(row.lastTopologySyncAt),
  },
  {
    title: t('monitoring.database.awsRdsAurora.list.action'),
    key: 'actions',
    align: 'center',
    width: 90,
    fixed: 'right',
    render: (row) => h(TfoTableActionMenu, {
      actions: [
        { key: 'qan', label: t('monitoring.database.awsRdsAurora.list.qan'), icon: 'carbon:analytics' },
        { key: 'dashboard', label: t('monitoring.database.awsRdsAurora.list.dashboard'), icon: 'carbon:dashboard' },
        { type: 'divider' },
        { key: 'remove', label: t('monitoring.database.awsRdsAurora.list.remove'), icon: 'carbon:trash-can', danger: true },
      ],
      onAction: (key: string) => {
        switch (key) {
          case 'qan':
            qanDrawerInstance.value = row;
            qanDrawerShow.value = true;
            break;
          case 'dashboard':
            router.push(`/db-monitoring/aws-rds-aurora/clusters/${row.id}`);
            break;
          case 'remove':
            handleDeregister(row);
            break;
        }
      },
    }),
  },
]);

const filteredClusters = computed(() => {
  return store.clusters.filter(c => {
    if (search.value && !c.clusterIdentifier.toLowerCase().includes(search.value.toLowerCase())) return false;
    if (engineFilter.value && c.engineType !== engineFilter.value) return false;
    if (statusFilter.value && c.clusterStatus !== statusFilter.value) return false;
    return true;
  });
});

function handleDeregister(cluster: AuroraCluster) {
  dialog.warning({
    title: t('monitoring.database.awsRdsAurora.list.deregisterTitle'),
    content: t('monitoring.database.awsRdsAurora.list.deregisterConfirm', { name: cluster.clusterIdentifier }),
    positiveText: t('monitoring.database.awsRdsAurora.list.deregister'),
    onPositiveClick: async () => {
      await store.deregisterCluster(cluster.id);
      message.success(t('monitoring.database.awsRdsAurora.list.deregistered'));
    },
  });
}

function goToOverview() {
  router.push('/db-monitoring/aws-rds-aurora');
}

onMounted(async () => {
  await store.fetchClusters();
});
</script>

<template>
  <div class="p-4 space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.awsRdsAurora.instancesPage.title')"
      :subtitle="t('monitoring.database.awsRdsAurora.instancesPage.subtitle')"
      icon="carbon:data-base"
    />

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.awsRdsAurora.list.totalClusters')"
        :value="store.clusters.length ?? 0"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.serverless')"
        :value="serverlessCount ?? 0"
        icon="carbon:function"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.global')"
        :value="globalCount ?? 0"
        icon="carbon:earth"
        accent="info"
      />
      <TfoStatCard
        :label="t('monitoring.database.awsRdsAurora.list.totalInstances')"
        :value="totalInstances ?? 0"
        icon="carbon:bare-metal-server"
        accent="success"
      />
    </div>

    <TfoCard size="small">
      <NSpace
        justify="space-between"
        align="center"
      >
        <NSpace>
          <NButton
            quaternary
            @click="goToOverview"
          >
            <template #icon>
              <TfoIcon icon="carbon:arrow-left" />
            </template>
          </NButton>
          <h2 class="text-lg font-semibold">
            {{ t('monitoring.database.awsRdsAurora.list.auroraClusters') }}
          </h2>
          <TfoTextInput
            v-model:value="search"
            :placeholder="t('monitoring.database.awsRdsAurora.list.searchClusters')"
            clearable
            style="width: 220px"
            size="small"
          >
            <template #prefix>
              <TfoIcon icon="carbon:search" />
            </template>
          </TfoTextInput>
          <TfoSelect
            v-model:value="engineFilter"
            :options="engineOptions"
            style="width: 150px"
            size="small"
          />
          <TfoSelect
            v-model:value="statusFilter"
            :options="statusOptions"
            style="width: 140px"
            size="small"
          />
        </NSpace>
        <NText
          depth="3"
          class="text-sm"
        >
          {{ t('monitoring.database.awsRdsAurora.list.clusterCount', { n: filteredClusters.length }, filteredClusters.length) }}
        </NText>
      </NSpace>
    </TfoCard>

    <TfoCard>
      <div class="table-content">
        <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'aws-rds-aurora-instance-list-view'"
          :scroll-x="1200"
          :columns="columns"
          :data="filteredClusters"
          :loading="store.loadingClusters"
          :row-key="(row: AuroraCluster) => row.id"
          clickable
          @row-click="(row: AuroraCluster) => router.push(`/db-monitoring/aws-rds-aurora/clusters/${row.id}`)"
        />
      </div>
    </TfoCard>
    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-aurora/InstanceListView.scss"></style>


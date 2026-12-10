<script setup lang="ts">
import { ref, computed, onMounted, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { TfoPageHeader, TfoIcon, TfoTableActionMenu , TfoTextInput,TfoSelect, TfoStatCard} from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import {
  NButton,
  NCard,
  NSpace,
  NTag,
  useMessage,
  useDialog,
} from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useDbAwsRdsPostgresqlStore } from '@/store/db-monitoring-aws-rds-postgresql';
import { QANCheckDrawer } from '@/components/db-monitoring';
import type { AwsRdsPostgresqlInstance } from '@/types/db-monitoring-aws-rds-postgresql';

const { t } = useI18n();
const router = useRouter();
const message = useMessage();
const dialog = useDialog();
const store = useDbAwsRdsPostgresqlStore();

const search = ref('');
const statusFilter = ref('');
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

const statusOptions = computed(() => [
  { label: t('monitoring.database.shared.status.all'), value: '' },
  { label: t('monitoring.database.shared.status.available'), value: 'available' },
  { label: t('monitoring.database.shared.status.modifying'), value: 'modifying' },
  { label: t('monitoring.database.shared.status.failed'), value: 'failed' },
]);

function statusTagType(status: string): 'success' | 'warning' | 'error' | 'default' {
  if (status === 'available') return 'success';
  if (['modifying', 'backing-up', 'upgrading', 'restoring'].includes(status)) return 'warning';
  if (status === 'failed') return 'error';
  return 'default';
}

const columns = computed<DataTableColumns<AwsRdsPostgresqlInstance>>(() => [
  {
    title: t('monitoring.database.shared.instance'),
    subtitle: t('monitoring.database.postgresql.sub.instanceId'),
    key: 'dbInstanceIdentifier',
    minWidth: 220,
    sorter: true,
    render: (row) => h('span', {
      class: 'cursor-pointer text-blue-400 hover:underline font-medium',
      onClick: () => router.push(`/db-monitoring/aws-rds-postgresql/instances/${row.id}`),
    }, row.displayName ?? row.dbInstanceIdentifier),
  },
  {
    title: t('monitoring.database.shared.status.label'),
    subtitle: t('monitoring.database.postgresql.sub.instanceStatus'),
    key: 'status',
    width: 120,
    sorter: true,
    render: (row) => h(NTag, {
      type: statusTagType(row.status),
      size: 'small',
    }, () => row.status),
  },
  {
    title: t('monitoring.database.shared.engine'),
    subtitle: t('monitoring.database.postgresql.sub.engineVersion'),
    key: 'engineVersion',
    width: 150,
    render: (row) => h(NTag, { type: 'success', size: 'small', bordered: false }, () => `PG ${row.engineVersion}`),
  },
  {
    title: t('monitoring.database.shared.class'),
    subtitle: t('monitoring.database.postgresql.sub.instanceClass'),
    key: 'dbInstanceClass',
    width: 140,
    sorter: true,
  },
  {
    title: t('monitoring.database.shared.storage'),
    subtitle: t('monitoring.database.postgresql.sub.allocatedStorage'),
    key: 'allocatedStorage',
    width: 130,
    align: 'right',
    render: (row) => `${row.allocatedStorage} GB`,
  },
  {
    title: t('monitoring.database.postgresql.stat.multiAz'),
    subtitle: t('monitoring.database.postgresql.sub.multiAzState'),
    key: 'multiAz',
    width: 130,
    align: 'center',
    render: (row) => row.multiAz
      ? h(NTag, { type: 'info', size: 'small', bordered: false }, () => t('monitoring.database.shared.yes'))
      : h('span', { class: 'text-gray-400' }, t('monitoring.database.shared.no')),
  },
  {
    title: t('monitoring.database.shared.availabilityZoneShort'),
    subtitle: t('monitoring.database.postgresql.sub.availabilityZone'),
    key: 'availabilityZone',
    width: 120,
  },
  {
    title: t('monitoring.database.shared.replicas'),
    subtitle: t('monitoring.database.postgresql.sub.replicaCount'),
    key: 'readReplicaIdentifiers',
    width: 130,
    align: 'center',
    render: (row) => h('span', { class: 'font-medium' }, String(row.readReplicaIdentifiers.length)),
  },
  {
    title: 'PI',
    subtitle: t('monitoring.database.postgresql.sub.performanceInsights'),
    key: 'performanceInsightsEnabled',
    width: 150,
    align: 'center',
    render: (row) => row.performanceInsightsEnabled
      ? h(NTag, { type: 'info', size: 'small', bordered: false }, () => t('monitoring.database.shared.on'))
      : h('span', { class: 'text-gray-400' }, '--'),
  },
  {
    title: t('monitoring.database.shared.action'),
    key: 'actions',
    align: 'center',
    width: 90,
    fixed: 'right',
    render: (row) => h(TfoTableActionMenu, {
      actions: [
        { key: 'qan', label: 'QAN', icon: 'carbon:analytics' },
        { key: 'dashboard', label: t('monitoring.database.shared.dashboard'), icon: 'carbon:dashboard' },
        { type: 'divider' },
        { key: 'remove', label: t('monitoring.database.shared.remove'), icon: 'carbon:trash-can', danger: true },
      ],
      onAction: (key: string) => {
        switch (key) {
          case 'qan':
            qanDrawerInstance.value = row;
            qanDrawerShow.value = true;
            break;
          case 'dashboard':
            router.push(`/db-monitoring/aws-rds-postgresql/instances/${row.id}`);
            break;
          case 'remove':
            handleDeregister(row);
            break;
        }
      },
    }),
  },
]);

const statTotal = computed(() => store.instances.length);
const statAvailable = computed(() => store.instances.filter((i) => i.status === 'available').length);
const statFailed = computed(() => store.instances.filter((i) => i.status === 'failed').length);
const statMultiAz = computed(() => store.instances.filter((i) => i.multiAz).length);

const filteredInstances = computed(() => {
  return store.instances.filter((i) => {
    if (search.value && !i.dbInstanceIdentifier.toLowerCase().includes(search.value.toLowerCase())) return false;
    if (statusFilter.value && i.status !== statusFilter.value) return false;
    return true;
  });
});

function handleDeregister(instance: AwsRdsPostgresqlInstance) {
  dialog.warning({
    title: t('monitoring.database.awsRdsPostgresql.removeInstanceTitle'),
    content: t('monitoring.database.awsRdsPostgresql.removeInstanceConfirm', { name: instance.dbInstanceIdentifier }),
    positiveText: t('monitoring.database.shared.remove'),
    onPositiveClick: async () => {
      await store.loadInstances();
      message.success(t('monitoring.database.awsRdsPostgresql.instanceRemoved'));
    },
  });
}

function goToOverview() {
  router.push('/db-monitoring/aws-rds-postgresql');
}

onMounted(async () => {
  await store.loadInstances();
});
</script>

<template>
  <div class="p-4 space-y-4">
    <TfoPageHeader
      :title="t('monitoring.database.awsRdsPostgresql.instancesPage.title')"
      :subtitle="t('monitoring.database.awsRdsPostgresql.instancesPage.subtitle')"
      icon="carbon:data-base"
    />

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.shared.instances')"
        :value="statTotal ?? 0"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.available')"
        :value="statAvailable ?? 0"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.failed')"
        :value="statFailed ?? 0"
        icon="carbon:warning-alt"
        accent="error"
      />
      <TfoStatCard
        :label="t('monitoring.database.postgresql.stat.multiAz')"
        :value="statMultiAz ?? 0"
        icon="carbon:replicate"
        accent="info"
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
            {{ t('monitoring.database.awsRdsPostgresql.instancesTitle') }}
          </h2>
          <TfoTextInput
            v-model:value="search"
            :placeholder="t('monitoring.database.awsRdsPostgresql.searchInstancesPlaceholder')"
            clearable
            style="width: 220px"
            size="small"
          >
            <template #prefix>
              <TfoIcon icon="carbon:search" />
            </template>
          </TfoTextInput>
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
          {{ t('monitoring.database.shared.instanceCount', { n: filteredInstances.length }, filteredInstances.length) }}
        </NText>
      </NSpace>
    </TfoCard>

    <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'aws-rds-postgresql-instance-list-view'"
      :columns="columns"
      :data="filteredInstances"
      :loading="store.loadingInstances"
      :row-key="(row: AwsRdsPostgresqlInstance) => row.id"
      :scroll-x="1380"
      clickable
      @row-click="(row: AwsRdsPostgresqlInstance) => router.push(`/db-monitoring/aws-rds-postgresql/instances/${row.id}`)"
    />
    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-postgresql/InstanceListView.scss"></style>


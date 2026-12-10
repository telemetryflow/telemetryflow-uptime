<script setup lang="ts">
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import { ref, computed, onMounted, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { TfoPageHeader, TfoIcon, TfoStatCard, TfoTableActionMenu, TfoModal, TfoFormItem, TfoSelect } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue'
import {
  NTag, NSpace, NSelect, NButton, NModal,
  NForm, NFormItem, NInput, useMessage,
} from 'naive-ui';
import { useDbAwsRdsMysqlStore } from '@/store/db-monitoring-aws-rds-mysql';
import { dbMonitoringAwsRdsMysqlApi } from '@/api/db-monitoring-aws-rds-mysql';
import { QANCheckDrawer } from '@/components/db-monitoring';
import type { DataTableColumns } from 'naive-ui';
import type { AwsRdsMysqlInstance, DiscoveredInstance } from '@/types/db-monitoring-aws-rds-mysql';

const { t } = useI18n();
const router = useRouter();
const message = useMessage();
const store = useDbAwsRdsMysqlStore();

const statusFilter = ref('');
const engineFilter = ref('');
const showDiscoveryModal = ref(false);
const discoveredInstances = ref<DiscoveredInstance[]>([]);
const discoveryLoading = ref(false);
const selectedCredentialId = ref('');
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

const listStats = computed(() => {
  const rows = store.instances ?? [];
  return {
    total: rows.length,
    available: rows.filter((r) => r.dbStatus === 'available').length,
    replicas: rows.filter((r) => r.isReadReplica).length,
    multiAz: rows.filter((r) => r.multiAz).length,
  };
});

const mysqlEngineOptions = computed(() => [
  { label: t('monitoring.database.shared.all'), value: '' },
  { label: 'MySQL', value: 'mysql' },
  { label: 'MariaDB', value: 'mariadb' },
]);

const mysqlStatusOptions = computed(() => [
  { label: t('monitoring.database.shared.allStatus'), value: '' },
  { label: t('monitoring.database.shared.available'), value: 'available' },
  { label: t('monitoring.database.shared.failed'), value: 'failed' },
]);

const columns = computed<DataTableColumns<AwsRdsMysqlInstance>>(() => [
  { title: t('monitoring.database.awsRdsMysql.col.displayName'), subtitle: t('monitoring.database.mysql.sub.instance'), key: 'displayName', ellipsis: { tooltip: true }, minWidth: 220,
    render: (row) => row.displayName || row.dbInstanceIdentifier },
  { title: t('monitoring.database.shared.engine'), subtitle: t('monitoring.database.mysql.sub.engine'), key: 'engine', width: 140,
    render: (row) => `${row.engine} ${row.engineVersion || ''}` },
  { title: t('monitoring.database.shared.instanceClass'), subtitle: t('monitoring.database.mysql.sub.class'), key: 'dbInstanceClass', width: 140 },
  { title: t('monitoring.database.shared.status'), subtitle: t('monitoring.database.mysql.sub.status'), key: 'dbStatus', width: 120,
    render: (row) => {
      const color = (row.dbStatus === 'available' ? 'success' : row.dbStatus === 'failed' ? 'error' : 'warning') as 'success' | 'error' | 'warning';
      return h(NTag, { type: color, size: 'small' }, () => row.dbStatus);
    }},
  { title: t('monitoring.database.awsRdsMysql.col.storageGb'), subtitle: t('monitoring.database.mysql.sub.storageGb'), key: 'allocatedStorage', width: 130 },
  { title: t('monitoring.database.awsRdsMysql.col.multiAz'), subtitle: t('monitoring.database.mysql.sub.multiAz'), key: 'multiAz', width: 130,
    render: (row) => h(NTag, { type: row.multiAz ? 'success' : 'default', size: 'small' }, () => row.multiAz ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no')) },
  { title: t('monitoring.database.shared.replica'), subtitle: t('monitoring.database.mysql.sub.replica'), key: 'isReadReplica', width: 120,
    render: (row) => h(NTag, { type: row.isReadReplica ? 'info' : 'default', size: 'small' }, () => row.isReadReplica ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no')) },
  { title: t('monitoring.database.shared.region'), subtitle: t('monitoring.database.mysql.sub.region'), key: 'availabilityZone', width: 120 },
  { title: t('monitoring.database.shared.action'), key: 'actions', align: 'center', width: 90, fixed: 'right',
    render: (row) => h(TfoTableActionMenu, {
      actions: [
        { key: 'qan', label: t('monitoring.database.shared.qan'), icon: 'carbon:query-queue' },
        { key: 'detail', label: t('monitoring.database.shared.detail'), icon: 'carbon:magnify' },
        { type: 'divider' },
        { key: 'remove', label: t('monitoring.database.shared.remove'), icon: 'carbon:trash-can', danger: true },
      ],
      onAction: (key: string) => handleRowAction(key, row),
    }),
  },
]);

function handleRowAction(key: string, row: AwsRdsMysqlInstance) {
  if (key === 'qan') {
    qanDrawerInstance.value = row;
    qanDrawerShow.value = true;
  } else if (key === 'detail') {
    router.push(`/db-monitoring/aws-rds-mysql/instances/${row.id}`);
  } else if (key === 'remove') {
    handleDeregister(row.id);
  }
}

async function handleDeregister(id: string) {
  try {
    await dbMonitoringAwsRdsMysqlApi.deleteInstance(id);
    message.success(t('monitoring.database.awsRdsMysql.msg.deregistered'));
    await store.loadInstances();
  } catch (e: any) { message.error(e.message); }
}

async function handleDiscover() {
  if (!selectedCredentialId.value) { message.warning(t('monitoring.database.awsRdsMysql.msg.selectCredentialFirst')); return; }
  discoveryLoading.value = true;
  try {
    const result = await dbMonitoringAwsRdsMysqlApi.discoverInstances(selectedCredentialId.value);
    discoveredInstances.value = result.candidates;
  } catch (e: any) { message.error(e.message); }
  finally { discoveryLoading.value = false; }
}

async function handleRegister(identifier: string) {
  try {
    await dbMonitoringAwsRdsMysqlApi.registerInstance({
      credentialId: selectedCredentialId.value,
      dbInstanceIdentifier: identifier,
    });
    message.success(t('monitoring.database.awsRdsMysql.msg.registered', { identifier }));
    await store.loadInstances();
  } catch (e: any) { message.error(e.message); }
}

onMounted(() => store.loadInstances());
</script>

<template>
  <div class="aws-rds-mysql-instances table-content">
    <TfoPageHeader
      :title="t('monitoring.database.awsRdsMysql.instancesPage.title')"
      :subtitle="t('monitoring.database.awsRdsMysql.instancesPage.subtitle')"
      icon="carbon:data-base"
    />

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.mysql.stat.totalInstances')"
        :value="listStats.total ?? 0"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mysql.stat.available')"
        :value="listStats.available ?? 0"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.mysql.stat.readReplicas')"
        :value="listStats.replicas ?? 0"
        icon="carbon:copy"
        accent="info"
      />
      <TfoStatCard
        :label="t('monitoring.database.mysql.stat.multiAz')"
        :value="listStats.multiAz ?? 0"
        icon="carbon:network-3"
        accent="warning"
      />
    </div>
    <TfoCard :title="t('monitoring.database.awsRdsMysql.list.title')">
      <template #actions>
        <n-space>
          <TfoSelect
            v-model:value="engineFilter"
            :options="mysqlEngineOptions"
            style="width: 130px"
          />
          <TfoSelect
            v-model:value="statusFilter"
            :options="mysqlStatusOptions"
            style="width: 130px"
          />
          <n-button
            type="primary"
            @click="showDiscoveryModal = true"
          >
            <template #icon>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t('monitoring.database.awsRdsMysql.registerInstance') }}
          </n-button>
        </n-space>
      </template>

      <TfoDataTable
        show-count
        :count-label="t('monitoring.database.shared.records')"
        exportable
        :export-filename="'aws-rds-mysql-instances'"
        :scroll-x="1210"
        :columns="columns"
        :data="store.instances"
        :loading="store.loading"
      />
    </TfoCard>

    <!-- Discovery Modal -->
    <TfoModal
      v-model:show="showDiscoveryModal"
      :title="t('monitoring.database.awsRdsMysql.discovery.title')"
      :width="700"
    >
      <n-space vertical>
        <TfoFormItem :label="t('monitoring.database.awsRdsMysql.discovery.selectCredential')">
          <TfoSelect
            v-model:value="selectedCredentialId"
            :options="store.credentials.map((c: any) => ({ label: c.name, value: c.id }))"
            :placeholder="t('monitoring.database.awsRdsMysql.discovery.selectCredentialPlaceholder')"
            @update:value="handleDiscover"
          />
        </TfoFormItem>
        <TfoDataTable
        show-count
        :count-label="t('monitoring.database.shared.records')"
        exportable
        :export-filename="'aws-rds-mysql-instances'"
          v-if="discoveredInstances.length"
          :scroll-x="1000"
          :columns="([
            { title: t('monitoring.database.awsRdsMysql.col.identifier'), subtitle: t('monitoring.database.mysql.sub.identifier'), key: 'dbInstanceIdentifier' },
            { title: t('monitoring.database.shared.engine'), subtitle: t('monitoring.database.mysql.sub.engine'), key: 'engine' },
            { title: t('monitoring.database.awsRdsMysql.col.class'), subtitle: t('monitoring.database.mysql.sub.class'), key: 'dbInstanceClass' },
            { title: t('monitoring.database.shared.status'), subtitle: t('monitoring.database.mysql.sub.status'), key: 'dbStatus' },
            { title: t('monitoring.database.shared.action'), key: 'action', render: (row: any) => h(TfoTableActions, { actions: [{ key: 'register', icon: 'carbon:add', label: t('monitoring.database.awsRdsMysql.action.register'), variant: 'primary' }], onAction: () => handleRegister(row.dbInstanceIdentifier) }) },
          ] as any)"
          :data="discoveredInstances"
          :loading="discoveryLoading"
        />
      </n-space>
    </TfoModal>
    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-mysql/InstanceListView.scss"></style>


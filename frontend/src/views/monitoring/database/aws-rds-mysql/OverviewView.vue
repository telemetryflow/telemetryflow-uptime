<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { TfoIcon, TfoStatCard, TfoHealthDonut, TfoSectionCard, TfoSelect } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue'
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import {
  NTag, NSpace, NSelect, NButton,
  NText, useMessage,
} from 'naive-ui';
import { useDbAwsRdsMysqlStore } from '@/store/db-monitoring-aws-rds-mysql';
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import { useDbEngineInstances } from '@/composables/useDbEngineInstances';
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry';
import type { DataTableColumns } from 'naive-ui';
import type { AwsRdsMysqlInstance } from '@/types/db-monitoring-aws-rds-mysql';
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue';
import DbMetricsRenderer from '@/components/db-monitoring/DbMetricsRenderer.vue';
import { DbEmptyState, QANCheckDrawer } from '@/components/db-monitoring';

const { t } = useI18n();
const router = useRouter();
const message = useMessage();
const store = useDbAwsRdsMysqlStore();
const inventoryStore = useDbInventoryStore();
const { hasInstances, loading } = useDbEngineInstances('rds-mysql');

const firstInstanceId = computed(() =>
  store.instances[0]?.id || '',
);
const collapsedMetrics = ref(false);
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

const healthSegments = computed(() => [
  { label: t('monitoring.database.shared.healthy'), value: store.overview?.healthyInstances ?? 0, color: '#18a058' },
  { label: t('monitoring.database.shared.warning'), value: store.overview?.warningInstances ?? 0, color: '#f0a020' },
  { label: t('monitoring.database.shared.critical'), value: store.overview?.criticalInstances ?? 0, color: '#d03050' },
]);

const ENV_COLORS = ['#2080f0', '#18a058', '#f0a020', '#d03050', '#8a2be2', '#0891b2', '#e11d48'];

// Second Fleet-Health widget: distribution of instances by environment
// (falls back to provider grouping when environment is not set).
const envSegments = computed(() => {
  const list = store.instances;
  const useEnv = list.some((i: any) => i.environment);
  const field = useEnv ? 'environment' : 'provider';
  const counts = new Map<string, number>();
  for (const inst of list) {
    const key = String((inst as any)[field] || '—');
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].map(([label, value], idx) => ({
    label,
    value,
    color: ENV_COLORS[idx % ENV_COLORS.length],
  }));
});

const engineFilter = ref('');

const STAT_PANEL_IDS = ['DBM20451', 'DBM20452', 'DBM20453', 'DBM20454', 'DBM20455', 'DBM20456', 'DBM20457', 'DBM20458'];
const statValueMap: StatPanelValueMap = {
  DBM20451: computed(() => store.overview?.totalInstances ?? 0),
  DBM20452: computed(() => store.overview?.healthyInstances ?? 0),
  DBM20453: computed(() => store.overview?.warningInstances ?? 0),
  DBM20454: computed(() => store.overview?.criticalInstances ?? 0),
  DBM20455: computed(() => store.overview?.mysqlInstances ?? 0),
  DBM20456: computed(() => store.overview?.mariadbInstances ?? 0),
  DBM20457: computed(() => store.overview?.replicaInstances ?? 0),
  DBM20458: computed(() => store.overview?.totalStorage ?? 0),
};
const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap);

const engineOptions = computed(() => [
  { label: t('monitoring.database.awsRdsMysql.allEngines'), value: '' },
  { label: 'MySQL', value: 'mysql' },
  { label: 'MariaDB', value: 'mariadb' },
]);

const columns = computed<DataTableColumns<AwsRdsMysqlInstance>>(() => [
  { title: t('monitoring.database.awsRdsMysql.col.instance'), subtitle: t('monitoring.database.mysql.sub.instance'), key: 'displayName', ellipsis: { tooltip: true }, minWidth: 220,
    render: (row) => row.displayName || row.dbInstanceIdentifier },
  { title: t('monitoring.database.awsRdsMysql.col.engine'), subtitle: t('monitoring.database.mysql.sub.engine'), key: 'engine', width: 120,
    render: (row) => `${row.engine} ${row.engineVersion || ''}` },
  { title: t('monitoring.database.awsRdsMysql.col.class'), subtitle: t('monitoring.database.mysql.sub.class'), key: 'dbInstanceClass', width: 130 },
  { title: t('monitoring.database.awsRdsMysql.col.status'), subtitle: t('monitoring.database.mysql.sub.status'), key: 'dbStatus', width: 120,
    render: (row) => {
      const color = (row.dbStatus === 'available' ? 'success' : row.dbStatus === 'failed' ? 'error' : 'warning') as 'success' | 'error' | 'warning';
      return h(NTag, { type: color, size: 'small' }, () => row.dbStatus);
    }},
  { title: t('monitoring.database.awsRdsMysql.col.multiAz'), subtitle: t('monitoring.database.mysql.sub.multiAz'), key: 'multiAz', width: 130,
    render: (row) => h(NTag, { type: row.multiAz ? 'success' : 'default', size: 'small' }, () => row.multiAz ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no')) },
  { title: t('monitoring.database.awsRdsMysql.col.region'), subtitle: t('monitoring.database.mysql.sub.region'), key: 'availabilityZone', width: 120 },
  { title: t('monitoring.database.awsRdsMysql.col.actions'), key: 'actions', width: 110,
    render: (row) => h(TfoTableActions, {
      actions: [
        { key: 'qan', icon: 'carbon:query-queue', label: t('monitoring.database.awsRdsMysql.action.qan') },
        { key: 'details', icon: 'carbon:magnify', label: t('monitoring.database.awsRdsMysql.action.details') },
      ],
      onAction: (key: string) => handleRowAction(key, row),
    }),
  },
]);

function handleRowAction(key: string, row: AwsRdsMysqlInstance) {
  if (key === 'qan') {
    qanDrawerInstance.value = row;
    qanDrawerShow.value = true;
  } else if (key === 'details') {
    router.push({ name: 'DbInventoryDetail', params: { id: row.id } });
  }
}

import { h } from 'vue';

onMounted(async () => {
  await Promise.allSettled([store.loadOverview(), store.loadInstances()]);
});
</script>

<template>
  <div>
    <DbEmptyState
      v-if="!hasInstances && !loading"
      icon="carbon:cloud"
      :title="t('monitoring.database.awsRdsMysql.emptyTitle')"
      :subtitle="t('monitoring.database.awsRdsMysql.emptySubtitle')"
      :action-label="t('monitoring.database.awsRdsMysql.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <div
      v-else
      class="page"
    >
      <TfoPageHeader :title="t('monitoring.database.awsRdsMysql.title')">
        <template #actions>
          <n-space>
            <TfoSelect
              v-model:value="engineFilter"
              :options="engineOptions"
              style="width: 150px"
            />
            <n-button
              type="primary"
              @click="router.push('/db-monitoring/aws-rds-mysql/instances')"
            >
              <template #icon>
                <TfoIcon icon="carbon:list" />
              </template>
              {{ t('monitoring.database.awsRdsMysql.allInstances') }}
            </n-button>
            <n-button @click="router.push('/db-monitoring/aws-rds-mysql/credentials')">
              <template #icon>
                <TfoIcon icon="carbon:locked" />
              </template>
              {{ t('monitoring.database.awsRdsMysql.credentials') }}
            </n-button>
          </n-space>
        </template>
      </TfoPageHeader>

      <div class="stats-panel-grid">
        <TfoStatCard
          v-for="panel in panels"
          :key="panel.title"
          :label="panel.title"
          :value="panel.unit ? `${panel.value ?? '--'} ${panel.unit}` : String(panel.value ?? '--')"
          :icon="panel.icon ?? 'carbon:data-base'"
          :accent="(panel.color as any) ?? 'info'"
        />
      </div>

      <DbInstanceFilter engine-type="rds-mysql" />

      <TfoSectionCard
        :title="t('monitoring.database.awsRdsMysql.instances')"
        icon="carbon:data-base"
      >
        <template #actions>
          <span class="section-badge badge-warning"><span class="badge-number">{{ store.instances.length }}</span> {{ t('monitoring.database.awsRdsMysql.instancesCountLabel') }}</span>
        </template>
        <div class="table-content">
          <TfoDataTable
        show-count
        :count-label="t('monitoring.database.shared.records')"
        exportable
        :export-filename="'aws-rds-mysql-overview'"
            :scroll-x="950"
            :columns="columns"
            :data="store.instances"
            :loading="store.loading"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.database.awsRdsMysql.fleetHealth')"
        icon="carbon:health-cross"
      >
        <div class="grid grid--2">
          <TfoHealthDonut
            :title="t('monitoring.database.awsRdsMysql.fleetHealth')"
            icon="carbon:health-cross"
            :segments="healthSegments"
            :loading="store.loading"
            :total-label="t('monitoring.database.awsRdsMysql.instances')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.shared.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="store.loading"
            :total-label="t('monitoring.database.awsRdsMysql.instances')"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        v-if="firstInstanceId"
        :title="t('monitoring.database.awsRdsMysql.performanceMetrics')"
        icon="carbon:chart-line-data"
        v-model:collapsed="collapsedMetrics"
      >
        <template #actions>
          <span class="section-badge badge-success"><span class="badge-number">40</span> {{ t('monitoring.database.awsRdsMysql.chartsCountLabel') }}</span>
        </template>
        <DbMetricsRenderer
          :instance-id="firstInstanceId"
          db-type="rds-mysql"
        />
      </TfoSectionCard>
    </div>
    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-mysql/OverviewView.scss"></style>

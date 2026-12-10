<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { NTag } from 'naive-ui';
import { TfoPageHeader, TfoStatCard, timeCell } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue';
import { useDbPerconaStore } from '@/store/db-monitoring-percona';
import { h } from 'vue';
import { QANCheckDrawer } from '@/components/db-monitoring';

const { t } = useI18n();
const router = useRouter();
const store = useDbPerconaStore();
const qanDrawerShow = ref(false);
const qanDrawerInstance = ref<any>(null);

const totalCount = computed(() => store.instances?.length ?? 0);
const healthyCount = computed(() => store.instances?.filter((i: any) => i.status === 'healthy').length ?? 0);
const warningCount = computed(() => store.instances?.filter((i: any) => i.status === 'warning').length ?? 0);
const criticalCount = computed(() => store.instances?.filter((i: any) => i.status === 'critical').length ?? 0);

const instanceColumns = computed(() => [
  {
    title: t('monitoring.database.shared.name'),
    subtitle: t('monitoring.database.shared.col.nameSub'),
    key: 'name',
    minWidth: 220,
    sorter: (a: any, b: any) => a.name.localeCompare(b.name),
    render: (row: any) =>
      h('span', {
        style: 'color: var(--n-primary-color); cursor: pointer;',
        onClick: () => router.push({ name: 'DbInventoryDetail', params: { id: row.id } }),
      }, row.name),
  },
  { title: t('monitoring.database.shared.host'), subtitle: t('monitoring.database.shared.col.hostSub'), key: 'host', width: 200, render: (row: any) => `${row.host}:${row.port}` },
  {
    title: t('monitoring.database.shared.status'),
    subtitle: t('monitoring.database.shared.col.statusSub'),
    key: 'status',
    width: 120,
    render: (row: any) => {
      const typeMap: Record<string, 'success' | 'warning' | 'error' | 'default'> = {
        healthy: 'success', warning: 'warning', critical: 'error', unknown: 'default',
      };
      return h(NTag, { type: typeMap[row.status] ?? 'default', size: 'small' }, () => row.status);
    },
  },
  { title: t('monitoring.database.shared.created'), subtitle: t('monitoring.database.shared.col.createdSub'), key: 'createdAt', width: 180, render: (row: any) => timeCell(row.createdAt) },
  {
    title: t('monitoring.database.shared.actions'),
    subtitle: t('monitoring.database.shared.col.actionsSub'),
    key: 'actions',
    width: 110,
    render: (row: any) => h(TfoTableActions, {
      actions: [
        { key: 'qan', icon: 'carbon:analytics', label: 'QAN', variant: 'primary' },
        { key: 'detail', icon: 'carbon:magnify', label: t('monitoring.database.shared.detail') },
      ],
      onAction: (key: string) => {
        switch (key) {
          case 'qan':
            qanDrawerInstance.value = row;
            qanDrawerShow.value = true;
            break;
          case 'detail':
            router.push({ name: 'DbInventoryDetail', params: { id: row.id } });
            break;
        }
      },
    }),
  },
]);

onMounted(() => store.fetchInstances());
</script>

<template>
  <div class="page dbm-page">
    <TfoPageHeader
      :title="t('monitoring.database.percona.list.title')"
      icon="data-base"
      :subtitle="t('monitoring.database.percona.list.subtitle')"
    />

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.shared.totalInstances')"
        :value="String(totalCount)"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.healthy')"
        :value="String(healthyCount)"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.warning')"
        :value="String(warningCount)"
        icon="carbon:warning"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.shared.status.critical')"
        :value="String(criticalCount)"
        icon="carbon:close-outline"
        accent="error"
      />
    </div>

    <TfoDataTable
        exportable
        :export-filename="'percona-instances'"
      :title="t('monitoring.database.shared.instances')"
      icon="carbon:data-base"
      :columns="instanceColumns"
      :data="store.instances"
      :row-key="(row: any) => row.id"
      :loading="store.loading"
      :scroll-x="830"
      show-count
      :count-label="t('monitoring.database.shared.instancesLower')"
    />

    <QANCheckDrawer
      v-model:show="qanDrawerShow"
      :instance="qanDrawerInstance"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/percona/PerconaInstanceListView.scss"></style>

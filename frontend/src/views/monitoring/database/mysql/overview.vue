<script setup lang="ts">
import { ref, onMounted, computed, h } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { NCard, NTag, NButton, NSpin } from 'naive-ui'
import { TfoIcon, TfoStatCard, TfoPageHeader, TfoHealthDonut, TfoCard, TfoSectionCard } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import TfoTableActions from '@/platform/components/tables/TfoTableActions.vue'
import { useDbMysqlStore } from '@/store/db-monitoring-mysql'
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange'
import DbMetricsRenderer from '@/components/db-monitoring/DbMetricsRenderer.vue'
import DbInstanceFilter from '@/components/db-monitoring/DbInstanceFilter.vue'
import { DbEmptyState, QANCheckDrawer } from '@/components/db-monitoring'
import { useStatPanelsFromRegistry, type StatPanelValueMap } from '@/composables/useStatPanelsFromRegistry'

const { t } = useI18n()
const router = useRouter()
const store = useDbMysqlStore()
const { onTimeRangeChange } = useDbGlobalTimeRange()
const qanDrawerShow = ref(false)
const qanDrawerInstance = ref<any>(null)

const STAT_PANEL_IDS = ['DBM20001', 'DBM20002', 'DBM20003', 'DBM20004']
const statValueMap: StatPanelValueMap = {
  DBM20001: computed(() => store.stats?.instanceCount ?? 0),
  DBM20002: computed(() => store.onlineCount),
  DBM20003: computed(() => store.degradedCount),
  DBM20004: computed(() => store.offlineCount),
}
const panels = useStatPanelsFromRegistry(STAT_PANEL_IDS, statValueMap)

const collapsedMetrics = ref(false)
const firstInstanceId = computed(() => store.instances[0]?.id ?? '')

const healthSegments = computed(() => [
  { label: t('monitoring.database.shared.online'), value: store.onlineCount, color: '#18a058' },
  { label: t('monitoring.database.shared.degraded'), value: store.degradedCount, color: '#f0a020' },
  { label: t('monitoring.database.shared.offline'), value: store.offlineCount, color: '#d03050' },
])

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
})

const instanceColumns = computed(() => [
  {
    title: t('monitoring.database.shared.name'),
    subtitle: t('monitoring.database.shared.col.nameSub'),
    key: 'name',
    minWidth: 220,
    sorter: (a: any, b: any) => (a.displayName || a.name).localeCompare(b.displayName || b.name),
    render: (row: any) =>
      h('span', {
        class: 'cursor-pointer',
        style: 'color: var(--n-primary-color); cursor: pointer;',
        onClick: () => router.push({ name: 'DbInventoryDetail', params: { id: row.id } }),
      }, row.displayName || row.name),
  },
  {
    title: t('monitoring.database.shared.type'),
    subtitle: t('monitoring.database.shared.col.typeSub'),
    key: 'type',
    width: 110,
    render: (row: any) => h(NTag, { size: 'small', type: 'info', bordered: false }, () => row.type || 'mysql'),
  },
  { title: t('monitoring.database.shared.host'), subtitle: t('monitoring.database.shared.col.hostSub'), key: 'host', width: 180, render: (row: any) => `${row.host}:${row.port}` },
  { title: t('monitoring.database.shared.version'), subtitle: t('monitoring.database.shared.col.versionSub'), key: 'version', width: 150, render: (row: any) => row.version || '-' },
  {
    title: t('monitoring.database.shared.status'),
    subtitle: t('monitoring.database.shared.col.statusSub'),
    key: 'status',
    width: 120,
    render: (row: any) => {
      const status = String(row.status ?? '')
      const typeMap: Record<string, 'success' | 'warning' | 'error' | 'default'> = {
        online: 'success', healthy: 'success',
        degraded: 'warning',
        offline: 'error', unreachable: 'error',
      }
      return h(NTag, { type: typeMap[status] ?? 'default', size: 'small' }, () => status)
    },
  },
  {
    title: t('monitoring.database.shared.actions'),
    subtitle: t('monitoring.database.shared.col.actionsSub'),
    key: 'actions',
    width: 110,
    render: (row: any) => h(TfoTableActions, {
      actions: [
        { key: 'qan', icon: 'carbon:analytics', label: t('monitoring.database.mysql.overview.qan') },
        { key: 'detail', icon: 'carbon:magnify', label: t('monitoring.database.mysql.overview.detail') },
      ],
      onAction: (key: string) => {
        if (key === 'qan') {
          qanDrawerInstance.value = row
          qanDrawerShow.value = true
        } else if (key === 'detail') {
          router.push({ name: 'DbInventoryDetail', params: { id: row.id } })
        }
      },
    }),
  },
])

onMounted(async () => {
  await Promise.all([store.loadInstances(), store.loadStats()])
})

onTimeRangeChange(() => {
  store.loadStats()
})
</script>

<template>
  <div class="page dbm-page">
    <div v-if="store.loading" class="text-center py-16">
      <NSpin size="large" />
      <p class="text-sm text-gray-400 mt-4">{{ t('monitoring.database.mysql.overview.loadingInstances') }}</p>
    </div>
    <DbEmptyState
      v-else-if="store.instances.length === 0"
      icon="carbon:data-base"
      :title="t('monitoring.database.mysql.overview.emptyTitle')"
      :subtitle="t('monitoring.database.mysql.overview.emptySubtitle')"
      :action-label="t('monitoring.database.mysql.overview.addDatabase')"
      action-to="/db-monitoring/inventory/add"
    />
    <template v-else>
      <TfoPageHeader
        :title="t('monitoring.database.mysql.overview.title')"
        icon="data-base"
        :subtitle="t('monitoring.database.mysql.overview.subtitle')"
      >
        <template #actions>
          <NButton type="primary" @click="router.push({ name: 'DbMysqlInstances' })">
            <template #icon><TfoIcon icon="carbon:list" /></template>
            {{ t('monitoring.database.mysql.overview.allInstances') }}
          </NButton>
        </template>
      </TfoPageHeader>

      <div class="grid grid--stats">
        <TfoStatCard
          v-for="panel in panels"
          :key="panel.title"
          :label="panel.title"
          :value="panel.unit ? `${panel.value ?? '--'} ${panel.unit}` : String(panel.value ?? '--')"
          :icon="panel.icon ?? 'carbon:data-base'"
          :accent="(panel.color as any) ?? 'info'"
        />
      </div>

      <DbInstanceFilter engine-type="mysql" />

      <TfoCard icon="carbon:data-base">
        <template #title>{{ t('monitoring.database.shared.instances') }}</template>
        <template #actions>
          <span class="tfo-badge is-warning">{{ t('monitoring.database.mysql.overview.instancesCount', { n: store.instances.length }) }}</span>
        </template>
        <TfoDataTable
        show-count
        :count-label="t('monitoring.database.shared.records')"
        exportable
        :export-filename="'mysql-overview'"
          :columns="instanceColumns"
          :data="store.instances"
          :scroll-x="890"
          :row-key="(row: any) => row.id"
        />
      </TfoCard>

      <TfoSectionCard
        :title="t('monitoring.database.mysql.overview.fleetHealth')"
        icon="carbon:health-cross"
      >
        <div class="grid grid--2">
          <TfoHealthDonut
            :title="t('monitoring.database.mysql.overview.fleetHealth')"
            icon="carbon:health-cross"
            :segments="healthSegments"
            :loading="store.loading"
            :total-label="t('monitoring.database.shared.instances')"
          />
          <TfoHealthDonut
            :title="t('monitoring.database.shared.byEnvironment')"
            icon="carbon:categories"
            :segments="envSegments"
            :loading="store.loading"
            :total-label="t('monitoring.database.shared.instances')"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionCard
        v-if="firstInstanceId"
        :title="t('monitoring.database.mysql.overview.performanceMetrics')"
        icon="carbon:chart-line-data"
        v-model:collapsed="collapsedMetrics"
      >
        <template #actions>
          <span class="tfo-badge is-success">{{ t('monitoring.database.mysql.overview.chartsCount') }}</span>
        </template>
        <DbMetricsRenderer :instance-id="firstInstanceId" db-type="mysql" />
      </TfoSectionCard>
    </template>

    <QANCheckDrawer v-model:show="qanDrawerShow" :instance="qanDrawerInstance" />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mysql/overview.scss"></style>

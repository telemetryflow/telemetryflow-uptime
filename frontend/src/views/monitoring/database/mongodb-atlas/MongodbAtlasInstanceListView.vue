<script setup lang="ts">
import { computed, onMounted, h } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { NButton, NSpace } from 'naive-ui'
import { TfoIcon, TfoPageHeader, TfoBadge } from '@/platform'
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue'
import { useDbMongodbAtlasStore } from '@/store/db-monitoring-mongodb-atlas'
import { timeCell } from '@/platform'
import type { AtlasConnection } from '@/types/db-monitoring-mongodb-atlas'

type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info'

const router = useRouter()
const store = useDbMongodbAtlasStore()
const { t } = useI18n()

onMounted(async () => {
  await store.fetchConnections()
})

function goToOverview() {
  router.push({ name: 'DbMongodbAtlasOverview' })
}

function goToConnectionDetail(id: string) {
  router.push({ name: 'DbInventoryDetail', params: { id } })
}

function goToCreateConnection() {
  router.push({ name: 'DbMongodbAtlasInstanceCreate' })
}

function statusVariant(status: string): BadgeVariant {
  if (status === 'active') return 'success'
  if (status === 'error') return 'error'
  return 'default'
}

const totalConnections = computed(() => store.connections.length)
const activeConnections = computed(() => store.connections.filter((c: any) => c.status === 'active').length)
const errorConnections = computed(() => store.connections.filter((c: any) => c.status === 'error').length)
const totalClusters = computed(() =>
  store.connections.reduce((sum: number, c: any) => sum + (c.clusterCount ?? 0), 0),
)

const statusLabels = computed<Record<string, string>>(() => ({
  active: t('monitoring.database.mongodbAtlas.status.active'),
  error: t('monitoring.database.mongodbAtlas.status.error'),
  disabled: t('monitoring.database.mongodbAtlas.status.disabled'),
}))

const columns = computed(() => [
  {
    title: t('monitoring.database.mongodbAtlas.columns.name'),
    subtitle: t('monitoring.database.mongodbAtlas.colSub.name'),
    key: 'name',
    minWidth: 220,
    render: (row: AtlasConnection) =>
      h(NSpace, { align: 'center', size: 'small' }, () => [
        h(TfoIcon, { icon: 'carbon:data-base' }),
        h('span', row.name),
      ]),
  },
  { title: t('monitoring.database.mongodbAtlas.columns.projectId'), subtitle: t('monitoring.database.mongodbAtlas.colSub.atlasGroupId'), key: 'atlasGroupId', width: 200, ellipsis: { tooltip: true } },
  {
    title: t('monitoring.database.mongodbAtlas.columns.clusters'),
    subtitle: t('monitoring.database.mongodbAtlas.colSub.clusterCount'),
    key: 'clusterCount',
    width: 120,
    align: 'center' as const,
    render: (row: AtlasConnection) => row.clusterCount ?? 0,
  },
  {
    title: t('monitoring.database.mongodbAtlas.columns.interval'),
    subtitle: t('monitoring.database.mongodbAtlas.colSub.collectionInterval'),
    key: 'collectionInterval',
    width: 110,
    render: (row: AtlasConnection) => `${row.collectionInterval}s`,
  },
  {
    title: t('monitoring.database.mongodbAtlas.columns.lastSync'),
    subtitle: t('monitoring.database.mongodbAtlas.colSub.lastSyncAt'),
    key: 'lastSyncAt',
    width: 160,
    render: (row: AtlasConnection) =>
      row.lastSyncAt ? timeCell(row.lastSyncAt) : t('monitoring.database.shared.never'),
  },
  {
    title: t('monitoring.database.mongodbAtlas.columns.status'),
    subtitle: t('monitoring.database.mongodbAtlas.colSub.status'),
    key: 'status',
    width: 120,
    render: (row: AtlasConnection) =>
      h(TfoBadge, { variant: statusVariant(row.status) }, () => statusLabels.value[row.status] || row.status),
  },
])
</script>

<template>
  <div class="page mongodb-atlas-connections">
    <TfoPageHeader :title="t('monitoring.database.mongodbAtlas.list.pageTitle')" icon="cloud">
      <template #actions>
        <NSpace>
          <NButton @click="goToOverview">
            <template #icon><TfoIcon icon="carbon:arrow-left" /></template>
            {{ t('monitoring.database.mongodbAtlas.list.backToOverview') }}
          </NButton>
          <NButton type="primary" @click="goToCreateConnection">
            <template #icon><TfoIcon icon="carbon:add" /></template>
            {{ t('monitoring.database.mongodbAtlas.addConnection') }}
          </NButton>
        </NSpace>
      </template>
    </TfoPageHeader>

    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.database.mongodbAtlas.stats.totalConnections')"
        :value="totalConnections"
        icon="carbon:cloud"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbAtlas.stats.activeConnections')"
        :value="activeConnections"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbAtlas.stats.totalClusters')"
        :value="totalClusters"
        icon="carbon:data-base"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.mongodbAtlas.stats.errorConnections')"
        :value="errorConnections"
        icon="carbon:warning-alt"
        accent="error"
      />
    </div>

    <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      export-filename="atlas-instances"
      :title="t('monitoring.database.mongodbAtlas.list.tableTitle')"
      icon="carbon:cloud"
      :scroll-x="930"
      :columns="columns"
      :data="store.connections"
      :loading="store.loading"
      searchable
      :search-placeholder="t('monitoring.database.mongodbAtlas.list.searchPlaceholder')"
      :search-columns="['name', 'atlasGroupId', 'status']"
      clickable
      empty-icon="carbon:cloud"
      :empty-title="t('monitoring.database.mongodbAtlas.list.emptyTitle')"
      :empty-description="t('monitoring.database.mongodbAtlas.list.emptyDescription')"
      @row-click="(row: AtlasConnection) => goToConnectionDetail(row.id)"
    >
      <template #actions>
        <NButton type="primary" size="small" @click="goToCreateConnection">
          <template #icon><TfoIcon icon="carbon:add" /></template>
          {{ t('monitoring.database.mongodbAtlas.addConnection') }}
        </NButton>
      </template>
    </TfoDataTable>
  </div>
</template>

<script setup lang="ts">
import { computed, h } from 'vue'
import { useI18n } from 'vue-i18n'
import { NTag } from 'naive-ui'
import type { TfoDataTableColumns } from '@/platform/components/tables/TfoDataTable.vue'
import {
  TfoDataTable,
  TfoEmptyState,
  TfoSectionCard,
  TfoCountBadge,
  TfoTableActionMenu,
  TfoTableTitleCell,
} from '@/platform'
import { NetworkStatusBadge, NetworkDeviceTypeTag, NetworkVendorBadge, NetworkProtocolTag } from '@/views/network/shared'
import type { NetworkInventoryDevice } from '@/api/network-inventory'
import { timeCell } from '@/platform'

const { t } = useI18n()

const props = withDefaults(defineProps<{
  data: NetworkInventoryDevice[]
  total: number
  loading: boolean
  page: number
  pageSize: number
}>(), { pageSize: 20 })

const emit = defineEmits<{
  'page-change': [page: number]
  'row-click': [device: NetworkInventoryDevice]
  'test-reachability': [id: string]
  maintenance: [id: string]
  delete: [id: string]
  view: [id: string]
  edit: [id: string]
}>()

const MAX_TAG_CHIPS = 2

function envTagType(env?: string): 'success' | 'warning' | 'info' | 'error' | 'default' {
  switch (env?.toLowerCase()) {
    case 'production': return 'success'
    case 'staging': return 'warning'
    case 'development': return 'info'
    case 'dr': return 'error'
    default: return 'default'
  }
}

function renderTags(row: NetworkInventoryDevice) {
  if (!row.tags?.length) return h('span', '—')
  const visible = row.tags.slice(0, MAX_TAG_CHIPS)
  const rest = row.tags.length - visible.length
  const chips = visible.map(t =>
    h(NTag, { size: 'small', bordered: false, type: 'info', key: t.key }, () => `${t.key}=${t.value}`),
  )
  if (rest > 0) chips.push(h(NTag, { size: 'small', bordered: false, key: '__more' }, () => `+${rest}`))
  return h('div', { class: 'flex flex-wrap gap-1' }, chips)
}

const columns = computed(() => [
  {
    title: t('network.inventory.table.device'),
    subtitle: t('network.inventory.table.deviceSub'),
    key: 'name',
    minWidth: 220,
    render: (row) => h(TfoTableTitleCell, {
      title: row.displayName || row.name,
      subtitle: row.ipAddress,
      accent: true,
      mono: false,
    }),
  },
  {
    title: t('network.inventory.table.status'),
    subtitle: t('network.inventory.table.statusSub'),
    key: 'status',
    width: 120,
    render: (row) => h(NetworkStatusBadge, { status: row.status }),
  },
  {
    title: t('network.inventory.table.type'),
    subtitle: t('network.inventory.table.typeSub'),
    key: 'type',
    width: 130,
    render: (row) => h(NetworkDeviceTypeTag, { type: row.type }),
  },
  {
    title: t('network.inventory.table.vendor'),
    subtitle: t('network.inventory.table.vendorSub'),
    key: 'vendor',
    width: 140,
    render: (row) => h(NetworkVendorBadge, { vendor: row.vendor }),
  },
  {
    title: t('network.inventory.table.protocol'),
    subtitle: t('network.inventory.table.protocolSub'),
    key: 'connectionProtocol',
    width: 120,
    render: (row) => h(NetworkProtocolTag, { protocol: row.connectionProtocol }),
  },
  {
    title: t('network.inventory.table.site'),
    subtitle: t('network.inventory.table.siteSub'),
    key: 'site',
    width: 100,
    render: (row) => row.site || '—',
  },
  {
    title: t('network.inventory.table.environment'),
    subtitle: t('network.inventory.table.environmentSub'),
    key: 'environment',
    width: 130,
    render: (row) => row.environment
      ? h(NTag, { size: 'small', type: envTagType(row.environment), bordered: false }, () => row.environment)
      : h('span', '—'),
  },
  {
    title: t('network.inventory.table.tags'),
    subtitle: t('network.inventory.table.tagsSub'),
    key: 'tags',
    width: 180,
    render: renderTags,
  },
  {
    title: t('network.inventory.table.lastSeen'),
    subtitle: t('network.inventory.table.lastSeenSub'),
    key: 'lastSeenAt',
    width: 160,
    render: (row) => row.lastSeenAt ? timeCell(row.lastSeenAt) : h('span', '—'),
  },
  {
    title: t('network.inventory.table.action'),
    key: 'actions',
    width: 80,
    align: 'center',
    render: (row) => h(TfoTableActionMenu, {
      actions: [
        { key: 'view', label: t('network.inventory.actions.viewDetails'), icon: 'carbon:magnify' },
        { key: 'test', label: t('network.inventory.actions.testReachability'), icon: 'carbon:wifi' },
        { key: 'edit', label: t('network.inventory.actions.edit'), icon: 'carbon:edit' },
        { type: 'divider' },
        { key: 'maintenance', label: t('network.inventory.actions.setMaintenance'), icon: 'carbon:tools' },
        { key: 'delete', label: t('network.inventory.actions.deregister'), icon: 'carbon:trash-can', danger: true },
      ],
      onAction: (key: string) => {
        if (key === 'view') emit('view', row.id)
        else if (key === 'test') emit('test-reachability', row.id)
        else if (key === 'edit') emit('edit', row.id)
        else if (key === 'maintenance') emit('maintenance', row.id)
        else if (key === 'delete') emit('delete', row.id)
      },
    }),
  },
] as TfoDataTableColumns<NetworkInventoryDevice>)
</script>

<template>
  <TfoSectionCard :title="t('network.inventory.table.devices')" icon="carbon:data-table">
    <template #actions>
      <TfoCountBadge :count="total" :label="t('network.inventory.table.devicesLabel')" type="info" />
    </template>
    <TfoEmptyState
      v-if="!loading && data.length === 0"
      icon="carbon:network-3"
      :title="t('network.inventory.table.emptyTitle')"
      :description="t('network.inventory.table.emptyDescription')"
    />
    <TfoDataTable
      v-else
      :columns="columns"
      :data="data"
      :loading="loading"
      :row-key="(row: NetworkInventoryDevice) => row.id"
      :page="page"
      :page-size="pageSize"
      :item-count="total"
      remote
      clickable
      :scroll-x="1380"
      exportable
      export-filename="network-inventory"
      @row-click="(row: NetworkInventoryDevice) => emit('row-click', row)"
      @update:page="(p: number) => emit('page-change', p)"
    />
  </TfoSectionCard>
</template>

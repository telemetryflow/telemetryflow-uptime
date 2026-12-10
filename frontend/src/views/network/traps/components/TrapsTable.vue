<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NTag } from 'naive-ui'
import {
  TfoSectionCard, TfoDataTable, TfoEmptyState, TfoSpinner,
  TfoTableActionMenu, TfoTableTitleCell, timeCell,
} from '@/platform'
import type { TfoDataTableColumns } from '@/platform/components/tables/TfoDataTable.vue'
import type { NetworkTrap } from '@/api/network-monitoring'

defineProps<{
  data: NetworkTrap[]
  loading: boolean
}>()

const emit = defineEmits<{
  view: [trap: NetworkTrap]
  acknowledge: [id: string]
}>()

const { t } = useI18n()
const collapsed = ref(false)

function sevType(s: string): 'error' | 'warning' | 'info' | 'default' {
  const m: Record<string, 'error' | 'warning' | 'info' | 'default'> = {
    critical: 'error', major: 'error', minor: 'warning', warning: 'warning', info: 'default',
  }
  return m[s] ?? 'default'
}

const columns = computed(() => [
  { title: t('network.traps.table.timestamp'), subtitle: t('network.traps.table.timestampSub'), key: 'timestamp', width: 170, render: (r) => timeCell(r.timestamp) },
  {
    title: t('network.traps.table.severity'), subtitle: t('network.traps.table.severitySub'), key: 'severity', width: 110,
    render: (r) => h(NTag, { type: sevType(r.severity), size: 'small', round: true }, () => r.severity),
  },
  {
    title: t('network.traps.table.trap'), subtitle: t('network.traps.table.trapSub'), key: 'trapName', minWidth: 240,
    render: (r) => h(TfoTableTitleCell, { title: r.trapName, subtitle: r.enterpriseOid, mono: true, accent: true }),
  },
  {
    title: t('network.traps.table.device'), subtitle: t('network.traps.table.deviceSub'), key: 'deviceName', width: 180,
    render: (r) => h(TfoTableTitleCell, { title: r.deviceName, subtitle: r.sourceIp, size: 'sm' }),
  },
  { title: t('network.traps.table.message'), subtitle: t('network.traps.table.messageSub'), key: 'message', minWidth: 220, ellipsis: { tooltip: true } },
  {
    title: t('network.traps.table.status'), subtitle: t('network.traps.table.statusSub'), key: 'acknowledged', width: 130,
    render: (r) => h(NTag, { type: r.acknowledged ? 'success' : 'error', size: 'small' }, () => r.acknowledged ? t('network.traps.status.acknowledged') : t('network.traps.status.new')),
  },
  { title: t('network.traps.table.count'), subtitle: t('network.traps.table.countSub'), key: 'count', width: 110, align: 'center' },
  {
    title: t('network.traps.table.action'), key: 'actions', width: 80, align: 'center',
    render: (r) => h(TfoTableActionMenu, {
      actions: [
        { key: 'view', label: t('network.traps.actions.viewDetails'), icon: 'carbon:magnify' },
        { key: 'ack', label: t('network.traps.actions.acknowledge'), icon: 'carbon:checkmark-outline', disabled: r.acknowledged },
      ],
      onAction: (key: string) => {
        if (key === 'view') emit('view', r)
        else if (key === 'ack') emit('acknowledge', r.id)
      },
    }),
  },
] as TfoDataTableColumns<NetworkTrap>)
</script>

<template>
  <TfoSectionCard :title="t('network.traps.table.cardTitle')" icon="carbon:event-warning" accent="warning" v-model:collapsed="collapsed">
    <TfoSpinner v-if="loading" :label="t('network.traps.table.loading')" />
    <TfoEmptyState
      v-else-if="data.length === 0"
      icon="carbon:event-warning"
      :title="t('network.traps.table.empty.title')"
      :body="t('network.traps.table.empty.body')"
    />
    <TfoDataTable
      v-else
      :columns="columns"
      :data="data"
      :row-key="(r: NetworkTrap) => r.id"
      :scroll-x="1320"
      size="small"
      show-count
      count-label="traps"
      exportable
      export-filename="network-traps"
      searchable
      :search-placeholder="t('network.traps.table.searchPlaceholder')"
      clickable
      @row-click="(r: NetworkTrap) => emit('view', r)"
    />
  </TfoSectionCard>
</template>

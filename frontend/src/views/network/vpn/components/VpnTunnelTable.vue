<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NTag } from 'naive-ui'
import { TfoSectionCard, TfoDataTable, TfoTableActions, TfoEmptyState, TfoSpinner } from '@/platform'
import { fmtBytes, fmtUptime } from '@/views/network/shared/format'
import type { VpnTunnel } from '@/api/network-monitoring'

interface Props {
  tunnels: VpnTunnel[]
  loading?: boolean
}
defineProps<Props>()
const emit = defineEmits<{ (e: 'tunnel-select', tunnel: VpnTunnel): void }>()

const { t } = useI18n()
const collapsed = ref(false)
const statusType = (s: string) => (s === 'up' ? 'success' : s === 'down' ? 'error' : 'warning')

const columns = computed(() => [
  { title: t('network.vpn.table.tunnel'), subtitle: t('network.vpn.table.tunnelSub'), key: 'name', width: 180 },
  {
    title: t('network.shared.fields.status'), subtitle: t('network.vpn.table.statusSub'), key: 'status', width: 100,
    render: (r: VpnTunnel) => h(NTag, { type: statusType(r.status), size: 'small', round: true }, () => r.status),
  },
  {
    title: t('network.shared.fields.protocol'), subtitle: t('network.vpn.table.protocolSub'), key: 'protocol', width: 100,
    render: (r: VpnTunnel) => h(NTag, { size: 'small' }, () => r.protocol.toUpperCase()),
  },
  {
    title: t('network.vpn.table.peer'), subtitle: t('network.vpn.table.peerSub'), key: 'peerIp', width: 200,
    render: (r: VpnTunnel) =>
      h('div', [
        h('div', { style: { fontFamily: 'monospace', fontSize: '12px', fontWeight: 600 } }, r.peerIp),
        h('div', { style: { fontSize: '11px', opacity: 0.6 } }, r.remoteGateway),
      ]),
  },
  { title: t('network.vpn.table.gateway'), subtitle: t('network.vpn.table.gatewaySub'), key: 'localGateway', width: 140 },
  { title: t('network.shared.fields.encryption'), subtitle: t('network.vpn.table.encryptionSub'), key: 'encryptionAlgo', width: 140 },
  {
    title: t('network.vpn.table.in'), subtitle: t('network.vpn.table.inSub'), key: 'bytesIn', width: 100,
    sorter: (a: VpnTunnel, b: VpnTunnel) => a.bytesIn - b.bytesIn,
    render: (r: VpnTunnel) => fmtBytes(r.bytesIn),
  },
  {
    title: t('network.vpn.table.out'), subtitle: t('network.vpn.table.outSub'), key: 'bytesOut', width: 100,
    sorter: (a: VpnTunnel, b: VpnTunnel) => a.bytesOut - b.bytesOut,
    render: (r: VpnTunnel) => fmtBytes(r.bytesOut),
  },
  {
    title: t('network.vpn.table.uptime'), subtitle: t('network.vpn.table.uptimeSub'), key: 'uptimeSeconds', width: 100,
    render: (r: VpnTunnel) => fmtUptime(r.uptimeSeconds),
  },
  { title: t('network.shared.fields.device'), subtitle: t('network.vpn.table.deviceSub'), key: 'deviceName', width: 130 },
  {
    title: t('network.shared.table.action'), key: 'actions', width: 80, align: 'center' as const,
    render: (r: VpnTunnel) =>
      h(TfoTableActions, {
        actions: [{ key: 'view', icon: 'carbon:magnify', label: t('network.vpn.table.details') }],
        onAction: () => emit('tunnel-select', r),
      }),
  },
])
</script>

<template>
  <TfoSectionCard :title="t('network.vpn.table.title', { n: tunnels.length })" icon="carbon:vpn" accent="primary" v-model:collapsed="collapsed">
    <TfoSpinner v-if="loading" :label="t('network.vpn.table.loading')" />
    <TfoEmptyState v-else-if="tunnels.length === 0" icon="carbon:vpn" :title="t('network.vpn.table.emptyTitle')" :body="t('network.vpn.table.emptyBody')" />
    <TfoDataTable
      v-else
      :columns="columns"
      :data="tunnels"
      :row-key="(r: VpnTunnel) => r.id"
      :scroll-x="1380"
      size="small"
      show-count
      :count-label="t('network.vpn.table.countLabel')"
      exportable
      export-filename="vpn-tunnels"
      searchable
      :search-placeholder="t('network.vpn.table.searchPlaceholder')"
      :row-props="(r: VpnTunnel) => ({ style: 'cursor:pointer', onClick: () => emit('tunnel-select', r) })"
    />
  </TfoSectionCard>
</template>

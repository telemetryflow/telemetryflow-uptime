<script setup lang="ts">
// VpnDetailDrawer — standard right-side detail panel (TfoDetailPanel shell) for a
// single VPN tunnel: status/throughput stat strip, status banner, info KV, raw JSON.
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLayoutStore } from '@/platform/stores/layout'
import { TfoDetailPanel, TfoKeyValueColor, TfoButton } from '@/platform'
import type { ColorKeyValueRow } from '@/platform'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue'
import TfoRawJsonSection from '@/platform/components/detail/TfoRawJsonSection.vue'
import { fmtBytes, fmtUptime } from '@/views/network/shared/format'
import type { VpnTunnel } from '@/api/network-monitoring'

interface Props {
  tunnel: VpnTunnel | null
}
const props = defineProps<Props>()
const { t } = useI18n()
const layoutStore = useLayoutStore()

const statusColor = computed(() => {
  const s = props.tunnel?.status
  return s === 'up' ? '#22c55e' : s === 'down' ? '#ef4444' : '#f59e0b'
})
const bannerClass = computed(() => {
  const s = props.tunnel?.status
  return s === 'up' ? 'is-ok' : s === 'down' ? 'is-error' : 'is-warn'
})

const rawJsonData = computed<Record<string, unknown>>(
  () => (props.tunnel ?? {}) as unknown as Record<string, unknown>,
)

const items = computed<ColorKeyValueRow[]>(() => {
  const tun = props.tunnel
  if (!tun) return []
  return [
    { key: t('network.shared.fields.status'), value: tun.status, icon: 'carbon:activity', iconColor: statusColor.value, valueColor: statusColor.value },
    { key: t('network.shared.fields.protocol'), value: tun.protocol.toUpperCase(), icon: 'carbon:vpn', iconColor: '#6366f1' },
    { key: t('network.shared.fields.device'), value: tun.deviceName, icon: 'carbon:firewall', iconColor: '#3b82f6' },
    { key: t('network.vpn.detail.localGateway'), value: tun.localGateway, icon: 'carbon:location', iconColor: '#14b8a6', mono: true },
    { key: t('network.vpn.detail.remoteGateway'), value: tun.remoteGateway, icon: 'carbon:location-star', iconColor: '#0ea5e9', mono: true },
    { key: t('network.vpn.detail.peerIp'), value: tun.peerIp, icon: 'carbon:network-2', iconColor: '#8b5cf6', mono: true },
    { key: t('network.shared.fields.encryption'), value: tun.encryptionAlgo, icon: 'carbon:encryption', iconColor: '#22c55e' },
    { key: t('network.vpn.detail.bytesIn'), value: fmtBytes(tun.bytesIn), icon: 'carbon:arrow-down', iconColor: '#06b6d4', mono: true },
    { key: t('network.vpn.detail.bytesOut'), value: fmtBytes(tun.bytesOut), icon: 'carbon:arrow-up', iconColor: '#f59e0b', mono: true },
    { key: t('network.vpn.table.uptime'), value: fmtUptime(tun.uptimeSeconds), icon: 'carbon:timer', iconColor: '#8b5cf6' },
    { key: t('network.vpn.detail.lastRekey'), value: tun.lastRekey, icon: 'carbon:renew', iconColor: '#94a3b8' },
  ]
})
</script>

<template>
  <TfoDetailPanel
    :title="tunnel?.name ?? t('network.vpn.detail.title')"
    :subtitle="t('network.vpn.detail.subtitle')"
    icon="carbon:vpn"
  >
    <template v-if="tunnel" #stats>
      <TfoStatCard
        size="small"
        :label="t('network.shared.fields.status')"
        :value="tunnel.status"
        icon="carbon:activity"
        :value-color="statusColor"
      />
      <TfoStatCard
        size="small"
        :label="t('network.shared.fields.protocol')"
        :value="tunnel.protocol.toUpperCase()"
        icon="carbon:vpn"
        value-color="#6366f1"
      />
      <TfoStatCard
        size="small"
        :label="t('network.vpn.detail.bytesIn')"
        :value="fmtBytes(tunnel.bytesIn)"
        icon="carbon:arrow-down"
        value-color="#06b6d4"
      />
      <TfoStatCard
        size="small"
        :label="t('network.vpn.detail.bytesOut')"
        :value="fmtBytes(tunnel.bytesOut)"
        icon="carbon:arrow-up"
        value-color="#f59e0b"
      />
    </template>

    <template v-if="tunnel">
      <div class="status-banner detail-section" :class="bannerClass">
        <TfoIcon icon="carbon:vpn" :size="18" />
        <span>{{ tunnel.name }}</span>
        <span>·</span>
        <span>{{ tunnel.localGateway }} → {{ tunnel.remoteGateway }}</span>
      </div>

      <TfoKeyValueColor
        :title="t('network.vpn.detail.info')"
        icon="carbon:information"
        :rows="items"
        class="detail-section"
      />

      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('network.vpn.detail.rawJson')"
        :title="t('network.vpn.detail.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <template v-if="tunnel" #foot>
      <TfoButton variant="ghost" size="sm" @click="layoutStore.toggleDetailPanel(false)">
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped src="@/styles/sfc/views/network/_network-detail-drawer.scss"></style>

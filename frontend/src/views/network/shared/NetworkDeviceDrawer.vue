<script setup lang="ts">
// NetworkDeviceDrawer — standard right-side detail panel (TfoDetailPanel shell)
// for a single network inventory device: status strip, info KV table, raw JSON.
import { computed, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { TfoButton, TfoKeyValueColor } from '@/platform'
import type { ColorKeyValueRow } from '@/platform'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'
import TfoDetailPanel from '@/platform/components/overlays/TfoDetailPanel.vue'
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue'
import TfoRawJsonSection from '@/platform/components/detail/TfoRawJsonSection.vue'
import { useLayoutStore } from '@/platform/stores/layout'
import NetworkStatusBadge from './NetworkStatusBadge.vue'
import NetworkDeviceTypeTag from './NetworkDeviceTypeTag.vue'
import NetworkProtocolTag from './NetworkProtocolTag.vue'
import NetworkVendorBadge from './NetworkVendorBadge.vue'
import type { NetworkInventoryDevice } from '@/api/network-inventory'

const props = defineProps<{
  show: boolean
  device: NetworkInventoryDevice | null
}>()

const emit = defineEmits<{ 'update:show': [value: boolean] }>()

const { t } = useI18n()

// Bridge the show prop with the shared layout-store detail-panel state.
const layoutStore = useLayoutStore()
watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true })
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && props.show) emit('update:show', false)
  },
)

const STATUS_COLOR: Record<string, string> = {
  online: '#22c55e',
  degraded: '#f59e0b',
  offline: '#ef4444',
  maintenance: '#0ea5e9',
  unknown: '#94a3b8',
}
function statusColor(s?: string): string {
  return STATUS_COLOR[s ?? 'unknown'] ?? STATUS_COLOR.unknown
}

const bannerClass = computed(() => {
  switch (props.device?.status) {
    case 'online':
      return 'is-ok'
    case 'degraded':
      return 'is-warn'
    case 'offline':
      return 'is-error'
    default:
      return 'is-neutral'
  }
})
const bannerIcon = computed(() => {
  switch (props.device?.status) {
    case 'online':
      return 'carbon:checkmark-filled'
    case 'degraded':
      return 'carbon:warning-alt-filled'
    case 'offline':
      return 'carbon:close-filled'
    default:
      return 'carbon:help'
  }
})

const rawJsonData = computed<Record<string, unknown>>(
  () => (props.device ?? {}) as unknown as Record<string, unknown>,
)

const rows = computed<ColorKeyValueRow[]>(() => {
  const d = props.device
  if (!d) return []
  const list: ColorKeyValueRow[] = [
    { key: t('network.shared.name'), value: d.name, icon: 'carbon:network-3', iconColor: '#3b82f6', mono: true },
    { key: t('network.shared.displayName'), value: d.displayName || '—', icon: 'carbon:tag', iconColor: '#8b5cf6' },
    { key: t('network.shared.type'), icon: 'carbon:category', iconColor: '#6366f1', slot: 'type' },
    { key: t('network.shared.status'), icon: 'carbon:activity', iconColor: '#22c55e', slot: 'status' },
    { key: t('network.shared.vendor'), icon: 'carbon:enterprise', iconColor: '#0ea5e9', slot: 'vendor' },
    { key: t('network.shared.model'), value: d.model || '—', icon: 'carbon:model', iconColor: '#14b8a6' },
    { key: t('network.shared.ipAddress'), value: d.ipAddress, icon: 'carbon:ip', iconColor: '#06b6d4', mono: true },
    { key: t('network.shared.managementIp'), value: d.managementIp || '—', icon: 'carbon:network-2', iconColor: '#8b5cf6', mono: true },
    { key: t('network.shared.protocol'), icon: 'carbon:connect', iconColor: '#f59e0b', slot: 'protocol' },
    { key: t('network.shared.port'), value: d.port || '—', icon: 'carbon:plug', iconColor: '#94a3b8', mono: true },
    { key: t('network.shared.site'), value: d.site || '—', icon: 'carbon:location', iconColor: '#14b8a6' },
    { key: t('network.shared.location'), value: d.location || '—', icon: 'carbon:map', iconColor: '#0ea5e9' },
    { key: t('network.shared.environment'), value: d.environment || '—', icon: 'carbon:cloud', iconColor: '#6366f1' },
    { key: t('network.shared.errorCount'), value: d.errorCount, icon: 'carbon:warning', iconColor: d.errorCount > 0 ? '#ef4444' : '#22c55e', valueColor: d.errorCount > 0 ? '#ef4444' : undefined },
  ]
  if (d.lastError) {
    list.push({ key: t('network.shared.lastError'), value: d.lastError, icon: 'carbon:warning-alt', iconColor: '#ef4444', valueColor: '#ef4444' })
  }
  return list
})
</script>

<template>
  <TfoDetailPanel
    :title="device?.displayName || device?.name || t('network.shared.deviceDrawer.title')"
    :subtitle="t('network.shared.deviceDrawer.subtitle')"
    icon="carbon:network-3"
  >
    <template v-if="device" #stats>
      <TfoStatCard
        size="small"
        :label="t('network.shared.status')"
        :value="device.status"
        icon="carbon:activity"
        :value-color="statusColor(device.status)"
      />
      <TfoStatCard
        size="small"
        :label="t('network.shared.errorCount')"
        :value="String(device.errorCount)"
        icon="carbon:warning"
        :value-color="device.errorCount > 0 ? '#ef4444' : '#22c55e'"
      />
      <TfoStatCard
        size="small"
        :label="t('network.shared.type')"
        :value="device.type"
        icon="carbon:category"
        value-color="#6366f1"
      />
      <TfoStatCard
        size="small"
        :label="t('network.shared.protocol')"
        :value="device.connectionProtocol"
        icon="carbon:connect"
        value-color="#f59e0b"
      />
    </template>

    <template v-if="device">
      <div class="status-banner detail-section" :class="bannerClass">
        <TfoIcon :icon="bannerIcon" :size="18" />
        <span>{{ device.displayName || device.name }}</span>
        <span>·</span>
        <span>{{ device.ipAddress }}</span>
      </div>

      <TfoKeyValueColor
        :title="t('network.shared.deviceDrawer.info')"
        icon="carbon:information"
        :rows="rows"
        class="detail-section"
      >
        <template #value-type>
          <NetworkDeviceTypeTag :type="device.type" />
        </template>
        <template #value-status>
          <NetworkStatusBadge :status="device.status" />
        </template>
        <template #value-vendor>
          <NetworkVendorBadge :vendor="device.vendor" />
        </template>
        <template #value-protocol>
          <NetworkProtocolTag :protocol="device.connectionProtocol" />
        </template>
      </TfoKeyValueColor>

      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('network.shared.deviceDrawer.rawJson')"
        :title="t('network.shared.deviceDrawer.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <template v-if="device" #foot>
      <TfoButton variant="ghost" size="sm" @click="emit('update:show', false)">
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped src="@/styles/sfc/views/network/_network-detail-drawer.scss"></style>

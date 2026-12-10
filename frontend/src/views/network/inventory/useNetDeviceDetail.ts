import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ColorKeyValueRow } from '@/platform'
import {
  getNetworkInventoryDevice,
  deleteNetworkDevice,
  testDeviceReachability,
  type NetworkInventoryDevice,
} from '@/api/network-inventory'
import { formatDateTime } from '@/utils/format'

export function useNetDeviceDetail(id: string) {
  const { t } = useI18n()
  const device = ref<NetworkInventoryDevice | null>(null)
  const loading = ref(false)
  const testing = ref(false)

  const identityItems = computed<ColorKeyValueRow[]>(() => {
    const d = device.value
    if (!d) return []
    return [
      { key: t('network.inventory.detail.fields.name'), value: d.name, icon: 'carbon:network-3', iconColor: '#3b82f6', mono: true },
      { key: t('network.inventory.detail.fields.displayName'), value: d.displayName || '—', icon: 'carbon:tag', iconColor: '#8b5cf6' },
      { key: t('network.inventory.detail.fields.model'), value: d.model || '—', icon: 'carbon:model', iconColor: '#14b8a6' },
      { key: t('network.inventory.detail.fields.firmwareOs'), value: d.firmwareVersion || '—', icon: 'carbon:chip', iconColor: '#0ea5e9', mono: true },
      { key: t('network.inventory.detail.fields.serialNumber'), value: d.serialNumber || '—', icon: 'carbon:barcode', iconColor: '#6366f1', mono: true },
      { key: t('network.inventory.detail.fields.errorCount'), value: d.errorCount, icon: 'carbon:warning', iconColor: d.errorCount > 0 ? '#ef4444' : '#22c55e', valueColor: d.errorCount > 0 ? '#ef4444' : undefined },
    ]
  })

  const connectionItems = computed<ColorKeyValueRow[]>(() => {
    const d = device.value
    if (!d) return []
    return [
      { key: t('network.inventory.detail.fields.ipAddress'), value: d.ipAddress, icon: 'carbon:ip', iconColor: '#06b6d4', mono: true },
      { key: t('network.inventory.detail.fields.managementIp'), value: d.managementIp || '—', icon: 'carbon:network-2', iconColor: '#8b5cf6', mono: true },
      { key: t('network.inventory.detail.fields.hostname'), value: d.hostname || '—', icon: 'carbon:bare-metal-server', iconColor: '#3b82f6', mono: true },
      { key: t('network.inventory.detail.fields.port'), value: d.port || '—', icon: 'carbon:plug', iconColor: '#94a3b8', mono: true },
      { key: t('network.inventory.detail.fields.lastSeen'), value: d.lastSeenAt ? formatDateTime(d.lastSeenAt) : '—', icon: 'carbon:time', iconColor: '#f59e0b', mono: true },
      { key: t('network.inventory.detail.fields.agent'), value: d.agentId || '—', icon: 'carbon:cube', iconColor: '#22c55e', mono: true },
    ]
  })

  const placementItems = computed<ColorKeyValueRow[]>(() => {
    const d = device.value
    if (!d) return []
    return [
      { key: t('network.inventory.detail.fields.site'), value: d.site || '—', icon: 'carbon:location', iconColor: '#14b8a6' },
      { key: t('network.inventory.detail.fields.location'), value: d.location || '—', icon: 'carbon:map', iconColor: '#0ea5e9' },
      { key: t('network.inventory.detail.fields.rack'), value: d.rack || '—', icon: 'carbon:data-center', iconColor: '#6366f1' },
      { key: t('network.inventory.detail.fields.environment'), value: d.environment || '—', icon: 'carbon:cloud', iconColor: '#8b5cf6' },
      { key: t('network.inventory.detail.fields.provider'), value: d.provider || '—', icon: 'carbon:enterprise', iconColor: '#3b82f6' },
      { key: t('network.inventory.detail.fields.region'), value: d.region || '—', icon: 'carbon:globe', iconColor: '#0ea5e9' },
    ]
  })

  const labelMap = computed(() =>
    Object.fromEntries((device.value?.tags ?? []).map(t => [t.key, t.value])),
  )

  const events = computed(() => {
    const d = device.value
    if (!d) return []
    const list = [
      {
        id: 'registered',
        timestamp: d.createdAt,
        type: 'info' as const,
        message: t('network.inventory.detail.events.registered'),
        source: 'inventory',
      },
      {
        id: 'status',
        timestamp: d.updatedAt,
        type: d.status === 'online' ? ('success' as const) : ('warning' as const),
        message: t('network.inventory.detail.events.status', { status: d.status }),
        source: 'poller',
      },
    ]
    if (d.lastError) {
      list.push({
        id: 'last-error',
        timestamp: d.updatedAt,
        type: 'warning' as const,
        message: d.lastError,
        source: 'poller',
      })
    }
    return list
  })

  async function fetchDevice() {
    loading.value = true
    try {
      device.value = await getNetworkInventoryDevice(id)
    } finally {
      loading.value = false
    }
  }

  async function runReachabilityTest(): Promise<{ reachable: boolean; latencyMs?: number }> {
    testing.value = true
    try {
      return await testDeviceReachability(id)
    } finally {
      testing.value = false
    }
  }

  async function deregister(): Promise<boolean> {
    if (!window.confirm(t('network.inventory.messages.confirmRemove'))) return false
    await deleteNetworkDevice(id)
    return true
  }

  onMounted(fetchDevice)

  return {
    device, loading, testing,
    identityItems, connectionItems, placementItems, labelMap, events,
    fetchDevice, runReachabilityTest, deregister,
  }
}

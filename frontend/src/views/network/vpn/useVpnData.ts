/**
 * useVpnData — state, filters, and health aggregations for the VPN Tunnels page.
 */
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { getVpnTunnels, type VpnTunnel } from '@/api/network-monitoring'
import { useLayoutStore } from '@/platform'

export interface DonutSegment {
  label: string
  value: number
  color: string
}

export function useVpnData() {
  const { t } = useI18n()
  const loading = ref(false)
  const tunnels = ref<VpnTunnel[]>([])

  const search = ref('')
  const protocolFilter = ref<string[]>([])
  const statusFilter = ref<string[]>([])

  const selectedTunnel = ref<VpnTunnel | null>(null)
  const layoutStore = useLayoutStore()

  async function load() {
    loading.value = true
    try {
      tunnels.value = await getVpnTunnels()
    } catch {
      // surfaces via empty state
    } finally {
      loading.value = false
    }
  }
  onMounted(load)

  const filtered = computed(() =>
    tunnels.value.filter((t) =>
      (!search.value ||
        t.name.toLowerCase().includes(search.value.toLowerCase()) ||
        t.remoteGateway.includes(search.value) ||
        t.peerIp.includes(search.value)) &&
      (!protocolFilter.value.length || protocolFilter.value.includes(t.protocol)) &&
      (!statusFilter.value.length || statusFilter.value.includes(t.status)),
    ),
  )

  const upCount = computed(() => tunnels.value.filter((t) => t.status === 'up').length)
  const downCount = computed(() => tunnels.value.filter((t) => t.status === 'down').length)
  const degradedCount = computed(() => tunnels.value.filter((t) => t.status === 'degraded').length)
  const totalBytesIn = computed(() => tunnels.value.reduce((s, t) => s + t.bytesIn, 0))
  const totalBytesOut = computed(() => tunnels.value.reduce((s, t) => s + t.bytesOut, 0))

  const healthSegments = computed<DonutSegment[]>(() =>
    [
      { label: t('network.vpn.health.up'), value: upCount.value, color: '#10b981' },
      { label: t('network.vpn.health.degraded'), value: degradedCount.value, color: '#f59e0b' },
      { label: t('network.vpn.health.down'), value: downCount.value, color: '#ef4444' },
    ].filter((s) => s.value > 0),
  )

  function openDetail(tunnel: VpnTunnel) {
    selectedTunnel.value = tunnel
    layoutStore.toggleDetailPanel(true)
  }

  return {
    loading, tunnels, filtered,
    search, protocolFilter, statusFilter,
    upCount, downCount, degradedCount, totalBytesIn, totalBytesOut, healthSegments,
    selectedTunnel, openDetail,
    reload: load,
  }
}

import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  getNetworkInventoryStats,
  listNetworkInventory,
  type NetworkInventoryDevice,
  type NetworkInventoryStats,
} from '@/api/network-inventory'
import type { HealthGridStatus, HealthGridTile, UsageMeterItem } from '@/platform'

// Semantic palette — mirrors src/platform/styles/_tokens.scss ($tfo-success …).
// Data-viz colors are theme-independent by design, so canvas-rendered charts
// (donut / gauge) stay correct in both dark and light themes.
const STATUS_COLORS: Record<string, string> = {
  online: '#22c55e',
  offline: '#ef4444',
  degraded: '#f59e0b',
  maintenance: '#8b5cf6',
  unknown: '#6b7280',
}

// Device-type palette — mirrors the --tfo-viz-* tokens (router/switch/firewall/…)
// so fleet composition colors match the rest of the network module (topology,
// service map) across both themes.
const TYPE_COLORS: Record<string, string> = {
  router: '#f59e0b',
  switch: '#22c55e',
  firewall: '#ef4444',
  'load-balancer': '#8b5cf6',
  'access-point': '#06b6d4',
  wlc: '#14b8a6',
  'ids-ips': '#ec4899',
  'vpn-gateway': '#646cff',
  proxy: '#f97316',
  'network-tap': '#3b82f6',
  'ot-gateway': '#f472b6',
  other: '#6b7280',
}

const SITE_COLOR = '#0d9488'
const VENDOR_COLORS = ['#0d9488', '#3b82f6', '#f97316', '#8b5cf6', '#ec4899', '#06b6d4', '#f59e0b', '#6b7280']

export function useNetFleetData() {
  const { t } = useI18n()
  const stats = ref<NetworkInventoryStats | null>(null)
  const devices = ref<NetworkInventoryDevice[]>([])
  const loading = ref(false)

  // ── Fleet health donut ─────────────────────────────────────────────────────
  const healthSegments = computed(() => {
    const s = stats.value
    if (!s) return []
    return [
      { key: 'online', label: t('network.inventory.status.online'), value: s.online },
      { key: 'offline', label: t('network.inventory.status.offline'), value: s.offline },
      { key: 'degraded', label: t('network.inventory.status.degraded'), value: s.degraded },
      { key: 'maintenance', label: t('network.inventory.status.maintenance'), value: s.maintenance },
      { key: 'unknown', label: t('network.inventory.status.unknown'), value: s.unknown },
    ]
      .filter(seg => seg.value > 0)
      .map(seg => ({ label: seg.label, value: seg.value, color: STATUS_COLORS[seg.key] }))
  })

  // ── Ranked lists (types / sites) ───────────────────────────────────────────
  function toTopList(map: Record<string, number> | undefined, colorOf: (key: string) => string) {
    const entries = Object.entries(map ?? {}).sort((a, b) => b[1] - a[1])
    const max = entries[0]?.[1] ?? 1
    return entries.map(([label, value]) => ({
      label,
      value,
      percent: Math.round((value / max) * 100),
      color: colorOf(label),
    }))
  }

  // i18n key (network.inventory.add.deviceType.*) → inventory type value
  const TYPE_I18N_KEYS: Record<string, string> = {
    router: 'router',
    switch: 'switch',
    firewall: 'firewall',
    'access-point': 'accessPoint',
    'load-balancer': 'loadBalancer',
    wlc: 'wlc',
    'ids-ips': 'idsIps',
    'vpn-gateway': 'vpnGateway',
    proxy: 'proxy',
    'network-tap': 'networkTap',
    'ot-gateway': 'otGateway',
    other: 'other',
  }

  const typeLabel = computed<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    for (const [type, key] of Object.entries(TYPE_I18N_KEYS)) map[type] = t(`network.inventory.add.deviceType.${key}`)
    return map
  })

  const typeItems = computed(() =>
    toTopList(stats.value?.byType, key => TYPE_COLORS[key] ?? '#6b7280'),
  )

  const siteItems = computed(() => toTopList(stats.value?.bySite, () => SITE_COLOR))

  // ── Vendor usage meters (derived from the device list) ────────────────────
  const vendorItems = computed<UsageMeterItem[]>(() => {
    const counts = new Map<string, number>()
    for (const d of devices.value) counts.set(d.vendor, (counts.get(d.vendor) ?? 0) + 1)
    const entries = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
    const max = entries[0]?.[1] ?? 1
    return entries.map(([vendor, count], i) => ({
      icon: 'carbon:chip',
      color: VENDOR_COLORS[i % VENDOR_COLORS.length],
      name: vendor,
      type: t('network.inventory.fleet.devices'),
      value: count,
      percentage: Math.round((count / max) * 100),
    }))
  })

  // ── PRTG-style health grid tiles ───────────────────────────────────────────
  const GRID_STATUS: Record<string, HealthGridStatus> = {
    online: 'up',
    degraded: 'degraded',
    offline: 'down',
    maintenance: 'unknown',
    unknown: 'unknown',
  }

  const healthTiles = computed<HealthGridTile[]>(() =>
    devices.value.map(d => ({
      id: d.id,
      name: d.displayName || d.name,
      ip: d.ipAddress,
      status: GRID_STATUS[d.status] ?? 'unknown',
      activeAlerts: d.errorCount > 0 ? d.errorCount : undefined,
      subtitle: typeLabel.value[d.type] ?? d.type,
    })),
  )

  // ── Fleet KPIs ─────────────────────────────────────────────────────────────
  const downCount = computed(() => (stats.value ? stats.value.offline + stats.value.degraded : 0))

  const reachabilityPct = computed(() => {
    const s = stats.value
    if (!s?.total) return 0
    return Math.round((s.online / s.total) * 1000) / 10
  })

  const gaugeColor = computed(() => {
    if (reachabilityPct.value >= 99) return STATUS_COLORS.online
    if (reachabilityPct.value >= 90) return STATUS_COLORS.degraded
    return STATUS_COLORS.offline
  })

  async function fetchAll() {
    loading.value = true
    try {
      const [s, list] = await Promise.all([
        getNetworkInventoryStats(),
        listNetworkInventory({ page: 1, pageSize: 200 }),
      ])
      stats.value = s
      devices.value = list.items
    } finally {
      loading.value = false
    }
  }

  onMounted(fetchAll)

  return {
    stats, devices, loading,
    healthSegments, typeItems, siteItems, vendorItems, healthTiles,
    downCount, reachabilityPct, gaugeColor,
    fetchAll,
  }
}

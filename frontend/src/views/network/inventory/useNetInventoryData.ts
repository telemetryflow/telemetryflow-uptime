import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useAppStore } from '@/store'
import {
  listNetworkInventory,
  getNetworkInventoryStats,
  deleteNetworkDevice,
  updateNetworkDevice,
  testDeviceReachability,
  type NetworkInventoryDevice,
  type NetworkInventoryStats,
} from '@/api/network-inventory'

const DEFAULT_STATS: NetworkInventoryStats = {
  total: 0, online: 0, offline: 0, degraded: 0, maintenance: 0, unknown: 0,
  byType: {}, bySite: {},
}

export function useNetInventoryData() {
  const { t } = useI18n()
  const appStore = useAppStore()
  const devices = ref<NetworkInventoryDevice[]>([])
  const total = ref(0)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const fleetStats = ref<NetworkInventoryStats>({ ...DEFAULT_STATS })

  // Seed filters from deep-link query params (e.g. fleet view drill-down)
  const route = useRoute()
  const search = ref((route?.query?.search as string) || '')
  const filterType = ref((route?.query?.type as string) || '')
  const filterStatus = ref((route?.query?.status as string) || '')
  const filterSite = ref((route?.query?.site as string) || '')
  const currentPage = ref(1)
  const pageSize = ref(20)

  // Detail drawer (row click → quick preview)
  const showDrawer = ref(false)
  const selectedDevice = ref<NetworkInventoryDevice | null>(null)

  // Per-device in-flight reachability test + last result
  const testingId = ref<string | null>(null)
  const lastTestResult = ref<{ id: string; reachable: boolean; latencyMs?: number } | null>(null)

  let refreshTimer: ReturnType<typeof setInterval> | null = null

  const downCount = computed(() => fleetStats.value.offline + fleetStats.value.degraded)
  const reachabilityPct = computed(() => {
    const t = fleetStats.value.total
    if (!t) return 0
    return Math.round((fleetStats.value.online / t) * 1000) / 10
  })

  async function fetchDevices() {
    loading.value = true
    try {
      const res = await listNetworkInventory({
        search: search.value || undefined,
        type: filterType.value || undefined,
        status: filterStatus.value || undefined,
        site: filterSite.value || undefined,
        page: currentPage.value,
        pageSize: pageSize.value,
      })
      devices.value = res.items
      total.value = res.total
    } finally {
      loading.value = false
    }
  }

  async function fetchStats() {
    const stats = await getNetworkInventoryStats()
    fleetStats.value = stats
  }

  async function removeDevice(id: string) {
    if (!window.confirm(t('network.inventory.messages.confirmRemove'))) return
    await deleteNetworkDevice(id)
    await Promise.all([fetchDevices(), fetchStats()])
  }

  function openDrawer(device: NetworkInventoryDevice) {
    selectedDevice.value = device
    showDrawer.value = true
  }

  async function testReachability(id: string): Promise<{ reachable: boolean; latencyMs?: number }> {
    testingId.value = id
    try {
      const res = await testDeviceReachability(id)
      lastTestResult.value = { id, ...res }
      return res
    } finally {
      testingId.value = null
    }
  }

  async function setMaintenance(id: string) {
    await updateNetworkDevice(id, { status: 'maintenance' })
    await Promise.all([fetchDevices(), fetchStats()])
  }

  async function refresh() {
    try {
      await Promise.all([fetchDevices(), fetchStats()])
      error.value = null
    } catch (e) {
      error.value = e instanceof Error ? e.message : t('network.inventory.messages.loadFailed')
    }
  }

  function startTimer() {
    if (refreshTimer) clearInterval(refreshTimer)
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(() => void refresh(), appStore.refreshInterval)
    }
  }

  onMounted(async () => {
    await refresh()
    startTimer()
  })

  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer)
  })

  watch(() => appStore.refreshInterval, () => startTimer())

  return {
    devices, total, loading, error, fleetStats,
    search, filterType, filterStatus, filterSite,
    currentPage, pageSize,
    downCount, reachabilityPct,
    showDrawer, selectedDevice, openDrawer,
    testingId, lastTestResult, testReachability, setMaintenance,
    fetchDevices, fetchStats, removeDevice,
  }
}

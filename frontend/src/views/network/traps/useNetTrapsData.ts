import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { getTraps, type NetworkTrap } from '@/api/network-monitoring'

export function useNetTrapsData() {
  const route = useRoute()

  const loading = ref(false)
  const traps = ref<NetworkTrap[]>([])

  const search = ref('')
  const severityFilter = ref<string[]>([])
  const statusFilter = ref<string[]>([])
  const oidFilter = ref('')
  const deviceFilter = ref<string[]>(route.query.device ? [route.query.device as string] : [])

  const showDrawer = ref(false)
  const selectedTrap = ref<NetworkTrap | null>(null)

  const deviceOptions = computed(() => {
    const seen = new Map<string, string>()
    traps.value.forEach(t => seen.set(t.deviceId, t.deviceName))
    return [...seen.entries()].map(([value, label]) => ({ label, value }))
  })

  const filtered = computed(() => traps.value.filter(t =>
    (!search.value
      || t.trapName.toLowerCase().includes(search.value.toLowerCase())
      || t.sourceIp.includes(search.value)
      || t.deviceName.toLowerCase().includes(search.value.toLowerCase()))
    && (!severityFilter.value.length || severityFilter.value.includes(t.severity))
    && (!statusFilter.value.length || statusFilter.value.some(s => s === 'acknowledged' ? t.acknowledged : !t.acknowledged))
    && (!oidFilter.value || t.enterpriseOid.includes(oidFilter.value))
    && (!deviceFilter.value.length || deviceFilter.value.includes(t.deviceId)),
  ))

  const criticalUnacked = computed(() =>
    traps.value.filter(t => t.severity === 'critical' && !t.acknowledged).length,
  )
  const unackedCount = computed(() => traps.value.filter(t => !t.acknowledged).length)
  const criticalCount = computed(() => traps.value.filter(t => t.severity === 'critical').length)
  const deviceCount = computed(() => new Set(traps.value.map(t => t.deviceId)).size)

  function openDrawer(trap: NetworkTrap) {
    selectedTrap.value = trap
    showDrawer.value = true
  }

  // Local acknowledge — the trap receiver has no ack endpoint yet; keeps the
  // triage workflow usable until the backend API lands.
  function acknowledge(id: string) {
    traps.value = traps.value.map(t => (t.id === id ? { ...t, acknowledged: true } : t))
    if (selectedTrap.value?.id === id) {
      selectedTrap.value = { ...selectedTrap.value, acknowledged: true }
    }
  }

  function resetFilters() {
    search.value = ''
    severityFilter.value = []
    statusFilter.value = []
    oidFilter.value = ''
    deviceFilter.value = []
  }

  async function fetchTraps() {
    loading.value = true
    try {
      traps.value = await getTraps()
    } finally {
      loading.value = false
    }
  }

  onMounted(fetchTraps)

  return {
    loading, traps, filtered,
    search, severityFilter, statusFilter, oidFilter, deviceFilter, deviceOptions,
    criticalUnacked, unackedCount, criticalCount, deviceCount,
    showDrawer, selectedTrap, openDrawer, acknowledge, resetFilters, fetchTraps,
  }
}

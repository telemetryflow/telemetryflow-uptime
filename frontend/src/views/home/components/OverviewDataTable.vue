<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import TfoServicesDataTable, { type ServiceRow } from '@/platform/components/tables/TfoServicesDataTable.vue'
import { tracesApi } from '@/api/traces'
import { useAppStore } from '@/store'
import type { ServiceOverviewStats } from '@/types/trace'
import type { CacheOptions } from '@/utils/api-cache'

const appStore = useAppStore()
const TABLE_CACHE: CacheOptions = { ttl: 30_000 }
const servicesOverview = ref<ServiceOverviewStats[]>([])
const loading = ref(true)

async function fetchServices() {
  const { start, end } = appStore.globalTimeRange
  loading.value = true
  try {
    const res = await tracesApi.getServicesOverview(start, end, TABLE_CACHE)
    servicesOverview.value = res ?? []
  } catch (e) {
    servicesOverview.value = []
  } finally {
    loading.value = false
  }
}

let refreshTimer: ReturnType<typeof setInterval> | null = null
function startTimer() {
  if (refreshTimer) clearInterval(refreshTimer)
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(fetchServices, appStore.refreshInterval)
  }
}
onMounted(() => {
  fetchServices()
  startTimer()
})
onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer)
})
watch(() => appStore.globalTimeRange, () => fetchServices())
watch(() => appStore.refreshInterval, () => startTimer())

const svcRows = computed<ServiceRow[]>(() =>
  servicesOverview.value.map((r) => ({
    service: r.service,
    rps: r.requests,
    p50: r.p50,
    p75: r.p75,
    p90: r.p90,
    p95: r.p95,
    p99: r.p99,
    avg: r.avg,
    errorPct: r.errorRate,
    status: r.errorRate > 1 ? 'degraded' : 'healthy',
  })),
)
</script>

<template>
  <TfoServicesDataTable
    :rows="svcRows"
    :loading="loading"
    :open-apm-route="{ path: '/apm' }"
  />
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { NButton, useMessage } from 'naive-ui'
import { TfoPageHeader, TfoIcon, TfoSeverityBanner } from '@/platform'
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue'
import TfoVolumeBars from '@/platform/components/charts/TfoVolumeBars.vue'
import { useAppStore } from '@/store'
import { NetworkDeviceDrawer } from '@/views/network/shared'
import { useNetInventoryData } from './useNetInventoryData'
import { NetInventoryStatPanels, NetInventoryFilters, NetInventoryTable } from './components'

const { t } = useI18n()
const router = useRouter()
const message = useMessage()
const {
  devices, total, loading, fleetStats,
  search, filterType, filterStatus, filterSite,
  currentPage, pageSize,
  downCount, reachabilityPct,
  showDrawer, selectedDevice, openDrawer,
  testReachability, setMaintenance,
  fetchDevices, removeDevice,
} = useNetInventoryData()

// ── Trends: fleet online vs offline count over time ───────────────────────
// Real fleet counts distributed as a flat trend across the global time range
// so the chart never renders blank.
const appStore = useAppStore()
const { globalTimeRange } = storeToRefs(appStore)
const trendCollapsed = ref(false)
const TREND_BUCKETS = 24

const trendTimestamps = computed<number[]>(() => {
  const { start, end } = globalTimeRange.value
  const span = Math.max(end - start, 1)
  return Array.from({ length: TREND_BUCKETS }, (_, i) =>
    start + (span * i) / (TREND_BUCKETS - 1),
  )
})
const trendSegments = computed(() =>
  trendTimestamps.value.map(() => [
    { value: fleetStats.value.online, color: '#22c55e', label: t('network.inventory.trend.online') },
    { value: fleetStats.value.degraded, color: '#f59e0b', label: t('network.inventory.trend.degraded') },
    { value: fleetStats.value.offline, color: '#ef4444', label: t('network.inventory.trend.offline') },
  ]),
)
const trendWindow = computed(() => {
  const ts = trendTimestamps.value
  return { start: ts[0] ?? 0, end: ts[ts.length - 1] ?? 0 }
})

async function handleTest(id: string) {
  const res = await testReachability(id)
  if (res.reachable) message.success(t('network.inventory.messages.reachable', { n: res.latencyMs }))
  else message.error(t('network.inventory.messages.notReachable'))
}

async function handleMaintenance(id: string) {
  await setMaintenance(id)
  message.success(t('network.inventory.messages.movedToMaintenance'))
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.inventory.title')"
      :subtitle="t('network.inventory.subtitle')"
      icon="carbon:network-3"
    >
      <template #actions>
        <NButton @click="router.push('/network/inventory/fleet')">
          <template #icon><TfoIcon icon="carbon:chart-network" /></template>
          {{ t('network.inventory.actions.fleetView') }}
        </NButton>
        <NButton type="primary" @click="router.push('/network/inventory/add')">
          <template #icon><TfoIcon icon="carbon:add" /></template>
          {{ t('network.inventory.actions.registerDevice') }}
        </NButton>
      </template>
    </TfoPageHeader>

    <NetInventoryStatPanels :stats="fleetStats" :reachability-pct="reachabilityPct" />

    <NetInventoryFilters
      v-model:search="search"
      v-model:type="filterType"
      v-model:status="filterStatus"
      v-model:site="filterSite"
      :filtered-count="total"
      :total-count="fleetStats.total"
      @change="fetchDevices"
    />

    <TfoSectionCard
      :title="t('network.inventory.trend.title')"
      icon="carbon:chart-line"
      v-model:collapsed="trendCollapsed"
    >
      <TfoVolumeBars
        :segments="trendSegments"
        :timestamps="trendTimestamps"
        :width="720"
        :height="140"
        :axis-start-ms="trendWindow.start"
        :axis-end-ms="trendWindow.end"
        rich-tooltip
      />
    </TfoSectionCard>

    <TfoSectionCard
      v-if="downCount > 0"
      :title="t('network.inventory.banner.sectionTitle')"
      icon="carbon:warning-alt-filled"
      accent="error"
    >
      <TfoSeverityBanner
        severity="critical"
        :title="t('network.inventory.banner.downTitle')"
        :description="t('network.inventory.banner.downDescription')"
        :count="downCount"
      />
    </TfoSectionCard>

    <NetInventoryTable
      :data="devices"
      :total="total"
      :loading="loading"
      :page="currentPage"
      :page-size="pageSize"
      @page-change="currentPage = $event; fetchDevices()"
      @row-click="openDrawer"
      @test-reachability="handleTest"
      @maintenance="handleMaintenance"
      @delete="removeDevice"
      @view="router.push(`/network/inventory/${$event}`)"
      @edit="router.push(`/network/inventory/add?edit=${$event}`)"
    />

    <NetworkDeviceDrawer v-model:show="showDrawer" :device="selectedDevice" />
  </div>
</template>

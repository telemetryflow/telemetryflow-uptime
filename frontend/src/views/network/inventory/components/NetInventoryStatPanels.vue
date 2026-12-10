<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { TfoStatCard } from '@/platform'
import type { NetworkInventoryStats } from '@/api/network-inventory'

const { t } = useI18n()

const props = defineProps<{
  stats: NetworkInventoryStats
  reachabilityPct: number
}>()

const downCount = computed(() => props.stats.offline + props.stats.degraded)

const reachabilityAccent = computed(() => {
  if (props.reachabilityPct >= 99) return 'success'
  if (props.reachabilityPct >= 90) return 'warning'
  return 'error'
})
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('network.inventory.stats.totalDevices')"
      :value="stats.total"
      icon="carbon:network-3"
      accent="primary"
      format="number"
    />
    <TfoStatCard
      :label="t('network.inventory.stats.up')"
      :value="stats.online"
      icon="carbon:checkmark-filled"
      accent="success"
      format="number"
    />
    <TfoStatCard
      :label="t('network.inventory.stats.downDegraded')"
      :value="downCount"
      icon="carbon:warning-filled"
      :accent="downCount > 0 ? 'error' : 'default'"
      format="number"
    />
    <TfoStatCard
      :label="t('network.inventory.stats.maintenance')"
      :value="stats.maintenance"
      icon="carbon:tools"
      accent="info"
      format="number"
    />
    <TfoStatCard
      :label="t('network.inventory.stats.offline')"
      :value="stats.offline"
      icon="carbon:error-filled"
      :accent="stats.offline > 0 ? 'error' : 'default'"
      format="number"
    />
    <TfoStatCard
      :label="t('network.inventory.stats.degraded')"
      :value="stats.degraded"
      icon="carbon:warning-alt"
      :accent="stats.degraded > 0 ? 'warning' : 'default'"
      format="number"
    />
    <TfoStatCard
      :label="t('network.inventory.stats.unknown')"
      :value="stats.unknown"
      icon="carbon:help"
      accent="default"
      format="number"
    />
    <TfoStatCard
      :label="t('network.inventory.stats.reachability')"
      :value="`${reachabilityPct}%`"
      icon="carbon:wifi"
      :accent="reachabilityAccent"
    />
  </div>
</template>

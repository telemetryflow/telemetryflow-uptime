<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { TfoStatCard } from '@/platform'

const { t } = useI18n()

const props = defineProps<{
  stats: {
    total: number
    online: number
    offline: number
    degraded: number
    maintenance: number
    unknown: number
  }
}>()

const offlineCount = computed(() => props.stats.offline + props.stats.degraded)
const reachabilityPct = computed(() =>
  props.stats.total > 0 ? Math.round((props.stats.online / props.stats.total) * 1000) / 10 : 100,
)
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('network.shared.fleet.totalDevices')"
      :value="stats.total"
      icon="carbon:network-3"
      accent="primary"
    />
    <TfoStatCard
      :label="t('network.shared.fleet.online')"
      :value="stats.online"
      icon="carbon:checkmark-filled"
      accent="success"
    />
    <TfoStatCard
      :label="t('network.shared.fleet.offlineDegraded')"
      :value="offlineCount"
      icon="carbon:warning-filled"
      accent="error"
    />
    <TfoStatCard
      :label="t('network.shared.fleet.maintenance')"
      :value="stats.maintenance"
      icon="carbon:settings"
      accent="info"
    />
    <TfoStatCard
      :label="t('network.shared.fleet.offline')"
      :value="stats.offline"
      icon="carbon:error-filled"
      :accent="stats.offline > 0 ? 'error' : 'default'"
    />
    <TfoStatCard
      :label="t('network.shared.fleet.degraded')"
      :value="stats.degraded"
      icon="carbon:warning-alt"
      :accent="stats.degraded > 0 ? 'warning' : 'default'"
    />
    <TfoStatCard
      :label="t('network.shared.fleet.unknown')"
      :value="stats.unknown"
      icon="carbon:help"
      accent="default"
    />
    <TfoStatCard
      :label="t('network.shared.fleet.reachability')"
      :value="`${reachabilityPct}%`"
      icon="carbon:wifi"
      accent="info"
    />
  </div>
</template>

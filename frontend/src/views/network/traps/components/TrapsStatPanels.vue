<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { TfoStatCard } from '@/platform'

defineProps<{
  total: number
  critical: number
  unacked: number
  devices: number
}>()

const { t } = useI18n()
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard :label="t('network.traps.stats.total')" :value="total" accent="primary" icon="carbon:event-warning" format="number" />
    <TfoStatCard :label="t('network.traps.stats.critical')" :value="critical" :accent="critical > 0 ? 'error' : 'default'" icon="carbon:error-filled" format="number" />
    <TfoStatCard :label="t('network.traps.stats.unacknowledged')" :value="unacked" :accent="unacked > 0 ? 'warning' : 'default'" icon="carbon:warning-alt" format="number" />
    <TfoStatCard :label="t('network.traps.stats.devices')" :value="devices" accent="info" icon="carbon:network-3" format="number" />
  </div>
</template>

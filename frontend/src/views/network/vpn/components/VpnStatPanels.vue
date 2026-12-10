<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { TfoStatCard } from '@/platform'
import { fmtBytes } from '@/views/network/shared/format'

interface Props {
  total: number
  up: number
  down: number
  degraded: number
  bytesIn: number
  bytesOut: number
}
const props = defineProps<Props>()

const { t } = useI18n()

const availability = computed(() =>
  props.total > 0 ? `${Math.round((props.up / props.total) * 100)}%` : '0%',
)
const totalTraffic = computed(() => fmtBytes(props.bytesIn + props.bytesOut))
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard :label="t('network.vpn.stats.total')" :value="String(total)" accent="primary" icon="carbon:vpn" />
    <TfoStatCard :label="t('network.vpn.stats.up')" :value="String(up)" accent="success" icon="carbon:checkmark-filled" />
    <TfoStatCard :label="t('network.vpn.stats.degraded')" :value="String(degraded)" accent="warning" icon="carbon:warning-alt" />
    <TfoStatCard :label="t('network.vpn.stats.down')" :value="String(down)" accent="error" icon="carbon:error-filled" />
    <TfoStatCard :label="t('network.vpn.stats.availability')" :value="availability" accent="success" icon="carbon:meter" />
    <TfoStatCard :label="t('network.vpn.stats.totalTraffic')" :value="totalTraffic" accent="info" icon="carbon:data-vis-4" />
    <TfoStatCard :label="t('network.vpn.stats.trafficIn')" :value="fmtBytes(bytesIn)" accent="info" icon="carbon:arrow-down" />
    <TfoStatCard :label="t('network.vpn.stats.trafficOut')" :value="fmtBytes(bytesOut)" accent="info" icon="carbon:arrow-up" />
  </div>
</template>

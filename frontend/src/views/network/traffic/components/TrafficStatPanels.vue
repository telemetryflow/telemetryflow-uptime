<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { TfoStatCard } from '@/platform'
import { fmtBytes, fmtNum } from '@/views/network/shared/format'

interface Props {
  bytesIn: number
  bytesOut: number
  flows: number
  conversations: number
}
defineProps<Props>()

const { t } = useI18n()
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard :label="t('network.traffic.stats.bandwidthIn')" :value="fmtBytes(bytesIn)" accent="info" icon="carbon:arrow-down" />
    <TfoStatCard :label="t('network.traffic.stats.bandwidthOut')" :value="fmtBytes(bytesOut)" accent="primary" icon="carbon:arrow-up" />
    <TfoStatCard :label="t('network.traffic.stats.totalFlows')" :value="fmtNum(flows)" accent="success" icon="carbon:flow" />
    <TfoStatCard :label="t('network.traffic.stats.conversations')" :value="fmtNum(conversations)" accent="warning" icon="carbon:arrows-horizontal" />
  </div>
</template>

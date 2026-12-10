<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { TfoStatCard } from '@/platform'

interface Props {
  recordCount: number
  totalQueries: number
  avgRtt: number
  p99Rtt: number
  nxdomainCount: number
  zoneCount: number
  typeCount: number
  topDomainQueries: number
}
defineProps<Props>()

const { t } = useI18n()
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard :label="t('network.dns.stat.records')" :value="String(recordCount)" accent="primary" icon="carbon:earth" />
    <TfoStatCard :label="t('network.dns.stat.queries')" :value="totalQueries.toLocaleString()" accent="info" icon="carbon:analytics" />
    <TfoStatCard :label="t('network.dns.stat.avgRtt')" :value="`${avgRtt.toFixed(1)} ms`" :accent="avgRtt > 10 ? 'warning' : 'success'" icon="carbon:time" />
    <TfoStatCard :label="t('network.dns.stat.p99Rtt')" :value="`${p99Rtt.toFixed(1)} ms`" :accent="p99Rtt > 50 ? 'warning' : 'success'" icon="carbon:meter" />
    <TfoStatCard :label="t('network.dns.stat.nxdomain')" :value="String(nxdomainCount)" :accent="nxdomainCount > 0 ? 'error' : 'success'" icon="carbon:warning-alt" />
    <TfoStatCard :label="t('network.dns.stat.zones')" :value="String(zoneCount)" accent="info" icon="carbon:tree-view" />
    <TfoStatCard :label="t('network.dns.stat.recordTypes')" :value="String(typeCount)" accent="default" icon="carbon:categories" />
    <TfoStatCard :label="t('network.dns.stat.topDomain')" :value="topDomainQueries.toLocaleString()" accent="primary" icon="carbon:chart-line-data" />
  </div>
</template>

<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NTag } from 'naive-ui'
import { TfoSectionCard, TfoDataTable, TfoEmptyState, TfoSpinner } from '@/platform'
import type { ZoneHealthRow } from '../useDnsData'

interface Props {
  zones: ZoneHealthRow[]
  loading?: boolean
}
defineProps<Props>()

const { t } = useI18n()
const collapsed = ref(false)

const healthOf = (z: ZoneHealthRow) => (z.nxdomainRate > 0.05 ? 'error' : z.avgResponseMs > 10 ? 'warning' : 'success')
const healthLabel = (z: ZoneHealthRow) =>
  z.nxdomainRate > 0.05 ? t('network.dns.zone.health.degraded') : z.avgResponseMs > 10 ? t('network.dns.zone.health.slow') : t('network.dns.zone.health.healthy')

const columns = computed(() => [
  { title: t('network.dns.zone.col.zone'), subtitle: t('network.dns.zone.col.zoneSub'), key: 'zone', width: 220 },
  {
    title: t('network.dns.zone.col.health'), subtitle: t('network.dns.zone.col.healthSub'), key: 'health', width: 110,
    render: (z: ZoneHealthRow) => h(NTag, { type: healthOf(z), size: 'small', round: true }, () => healthLabel(z)),
  },
  { title: t('network.dns.zone.col.records'), subtitle: t('network.dns.zone.col.recordsSub'), key: 'records', width: 100 },
  {
    title: t('network.dns.zone.col.queries'), subtitle: t('network.dns.zone.col.queriesSub'), key: 'queries24h', width: 120,
    sorter: (a: ZoneHealthRow, b: ZoneHealthRow) => a.queries24h - b.queries24h,
    render: (z: ZoneHealthRow) => h('span', z.queries24h.toLocaleString()),
  },
  {
    title: t('network.dns.zone.col.avgRtt'), subtitle: t('network.dns.msSub'), key: 'avgResponseMs', width: 100,
    render: (z: ZoneHealthRow) => h('span', z.avgResponseMs.toFixed(1)),
  },
  {
    title: t('network.dns.zone.col.nxdomain'), subtitle: t('network.dns.zone.col.nxdomainSub'), key: 'nxdomainRate', width: 110,
    render: (z: ZoneHealthRow) =>
      h('span', { style: { color: z.nxdomainRate > 0.05 ? '#ef4444' : 'inherit' } }, `${(z.nxdomainRate * 100).toFixed(2)}%`),
  },
])
</script>

<template>
  <TfoSectionCard :title="t('network.dns.zoneCard', { n: zones.length })" icon="carbon:network-4" accent="info" v-model:collapsed="collapsed">
    <TfoSpinner v-if="loading" :label="t('network.dns.loadingZones')" />
    <TfoEmptyState v-else-if="zones.length === 0" icon="carbon:network-4" :title="t('network.dns.noZones')" :body="t('network.dns.noZonesBody')" />
    <TfoDataTable v-else :columns="columns" :data="zones" :row-key="(z: ZoneHealthRow) => z.zone" size="small" show-count :count-label="t('network.dns.zonesCountLabel')" exportable export-filename="dns-zones" searchable :search-placeholder="t('network.dns.zonesSearchPlaceholder')" />
  </TfoSectionCard>
</template>

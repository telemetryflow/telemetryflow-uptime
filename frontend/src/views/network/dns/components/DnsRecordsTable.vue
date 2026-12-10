<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NTag } from 'naive-ui'
import { TfoSectionCard, TfoDataTable, TfoEmptyState, TfoSpinner, timeCell } from '@/platform'
import type { DnsRecord } from '@/api/network-monitoring'

interface Props {
  records: DnsRecord[]
  loading?: boolean
}
defineProps<Props>()

const { t } = useI18n()
const collapsed = ref(false)

const columns = computed(() => [
  { title: t('network.dns.rec.name'), subtitle: t('network.dns.rec.nameSub'), key: 'name', width: 240 },
  {
    title: t('network.dns.rec.type'), subtitle: t('network.dns.rec.typeSub'), key: 'type', width: 80,
    render: (r: DnsRecord) => h(NTag, { size: 'small' }, () => r.type),
  },
  { title: t('network.dns.rec.value'), subtitle: t('network.dns.rec.valueSub'), key: 'value', width: 240 },
  { title: t('network.dns.rec.ttl'), subtitle: t('network.dns.rec.ttlSub'), key: 'ttl', width: 80 },
  { title: t('network.dns.rec.zone'), subtitle: t('network.dns.rec.zoneSub'), key: 'zone', width: 140 },
  {
    title: t('network.dns.rec.queries'), subtitle: t('network.dns.rec.queriesSub'), key: 'queryCount24h', width: 110,
    sorter: (a: DnsRecord, b: DnsRecord) => a.queryCount24h - b.queryCount24h,
    render: (r: DnsRecord) => h('span', r.queryCount24h.toLocaleString()),
  },
  {
    title: t('network.dns.rec.avgRtt'), subtitle: t('network.dns.msSub'), key: 'avgResponseMs', width: 100,
    render: (r: DnsRecord) => h('span', { style: { color: r.avgResponseMs > 10 ? '#f59e0b' : 'inherit' } }, r.avgResponseMs.toFixed(1)),
  },
  {
    title: t('network.dns.rec.p99Rtt'), subtitle: t('network.dns.msSub'), key: 'p99ResponseMs', width: 100,
    render: (r: DnsRecord) => h('span', r.p99ResponseMs.toFixed(1)),
  },
  {
    title: t('network.dns.rec.nxdomain'), subtitle: t('network.dns.rec.nxdomainSub'), key: 'nxdomainRate', width: 110,
    sorter: (a: DnsRecord, b: DnsRecord) => a.nxdomainRate - b.nxdomainRate,
    render: (r: DnsRecord) =>
      h('span', { style: { color: r.nxdomainRate > 0.05 ? '#ef4444' : 'inherit', fontWeight: r.nxdomainRate > 0.05 ? 600 : 400 } }, `${(r.nxdomainRate * 100).toFixed(2)}%`),
  },
  { title: t('network.dns.rec.lastSeen'), subtitle: t('network.dns.rec.lastSeenSub'), key: 'lastSeen', width: 170, render: (r: DnsRecord) => timeCell(r.lastSeen) },
])
</script>

<template>
  <TfoSectionCard :title="t('network.dns.recordsCard', { n: records.length })" icon="carbon:document" accent="primary" v-model:collapsed="collapsed">
    <TfoSpinner v-if="loading" :label="t('network.dns.loadingRecords')" />
    <TfoEmptyState v-else-if="records.length === 0" icon="carbon:document" :title="t('network.dns.noRecords')" :body="t('network.dns.noRecordsBody')" />
    <TfoDataTable v-else :columns="columns" :data="records" :row-key="(r: DnsRecord) => r.id" :scroll-x="1380" size="small" show-count :count-label="t('network.dns.recordsCountLabel')" exportable export-filename="dns-records" searchable :search-placeholder="t('network.dns.recordsSearchPlaceholder')" />
  </TfoSectionCard>
</template>

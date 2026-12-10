<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NProgress } from 'naive-ui'
import { TfoSectionCard, TfoDataTable, TfoEmptyState, TfoSpinner } from '@/platform'
import { fmtBytes, fmtNum } from '@/views/network/shared/format'
import type { FlowTopTalker } from '@/api/network-monitoring'

interface Props {
  talkers: FlowTopTalker[]
  loading?: boolean
}
const props = defineProps<Props>()

const { t } = useI18n()
const collapsed = ref(false)
const maxBytes = computed(() => Math.max(...props.talkers.map((tk) => tk.bytesIn + tk.bytesOut), 1))

const columns = computed(() => [
  { title: '#', subtitle: t('network.traffic.talkers.cols.rank'), key: 'rank', width: 50, render: (_: FlowTopTalker, i: number) => i + 1 },
  {
    title: t('network.traffic.talkers.cols.host'), subtitle: t('network.traffic.talkers.cols.hostSub'), key: 'ip', width: 180,
    render: (r: FlowTopTalker) =>
      h('div', [
        h('div', { style: { fontWeight: 600, fontSize: '13px', fontFamily: 'monospace' } }, r.ip),
        r.hostname ? h('div', { style: { fontSize: '11px', opacity: 0.6 } }, r.hostname) : null,
      ]),
  },
  {
    title: t('network.traffic.talkers.cols.in'), subtitle: t('network.traffic.talkers.cols.inSub'), key: 'bytesIn', width: 100,
    sorter: (a: FlowTopTalker, b: FlowTopTalker) => a.bytesIn - b.bytesIn,
    render: (r: FlowTopTalker) => fmtBytes(r.bytesIn),
  },
  {
    title: t('network.traffic.talkers.cols.out'), subtitle: t('network.traffic.talkers.cols.outSub'), key: 'bytesOut', width: 100,
    sorter: (a: FlowTopTalker, b: FlowTopTalker) => a.bytesOut - b.bytesOut,
    render: (r: FlowTopTalker) => fmtBytes(r.bytesOut),
  },
  {
    title: t('network.traffic.talkers.cols.share'), subtitle: t('network.traffic.talkers.cols.shareSub'), key: 'pct', width: 150,
    render: (r: FlowTopTalker) => {
      const pct = Math.round(((r.bytesIn + r.bytesOut) / maxBytes.value) * 100)
      return h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px' } }, [
        h(NProgress, { type: 'line', percentage: pct, height: 6, showIndicator: false, style: { flex: 1 } }),
        h('span', { style: { fontSize: '12px', minWidth: '36px' } }, `${pct}%`),
      ])
    },
  },
  {
    title: t('network.traffic.talkers.cols.flows'), subtitle: t('network.traffic.talkers.cols.flowsSub'), key: 'flowCount', width: 80,
    sorter: (a: FlowTopTalker, b: FlowTopTalker) => a.flowCount - b.flowCount,
    render: (r: FlowTopTalker) => fmtNum(r.flowCount),
  },
  { title: t('network.traffic.talkers.cols.application'), subtitle: t('network.traffic.talkers.cols.applicationSub'), key: 'application', width: 110 },
  { title: t('network.traffic.talkers.cols.asName'), subtitle: t('network.traffic.talkers.cols.asNameSub'), key: 'asName', width: 130 },
])
</script>

<template>
  <TfoSectionCard :title="t('network.traffic.talkers.title', { n: talkers.length })" icon="carbon:chart-bar" accent="primary" v-model:collapsed="collapsed">
    <TfoSpinner v-if="loading" :label="t('network.traffic.talkers.loading')" />
    <TfoEmptyState
      v-else-if="talkers.length === 0"
      icon="carbon:chart-bar"
      :title="t('network.traffic.talkers.empty.title')"
      :body="t('network.traffic.talkers.empty.body')"
    />
    <TfoDataTable v-else :columns="columns" :data="talkers" :row-key="(r: FlowTopTalker) => r.ip" :scroll-x="920" size="small" show-count :count-label="t('network.traffic.talkers.countLabel')" exportable export-filename="network-top-talkers" searchable :search-placeholder="t('network.traffic.talkers.searchPlaceholder')" />
  </TfoSectionCard>
</template>

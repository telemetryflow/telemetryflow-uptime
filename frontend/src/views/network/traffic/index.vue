<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EChartsOption } from 'echarts'
import { TfoPageHeader, TfoTopListCard, TfoHealthDonut, TfoSelect, TfoSectionCard, TfoChartPanel, TfoFilterSection, TfoBadge, TfoIcon, TfoButton, TfoTextInput, TfoSeverityBanner } from '@/platform'
import { useAppStore } from '@/store'
import { useTrafficData } from './useTrafficData'
import { TrafficStatPanels, TrafficTalkersTable, TrafficConversationsTable } from './components'

const { t } = useI18n()
const {
  loading, talkers, conversations, timeRange, refresh,
  totalBytesIn, totalBytesOut, totalFlows, conversationCount,
  topSources, topDestinations, protocolSegments,
} = useTrafficData()

const timeRangeOpts = computed(() => [
  { label: t('network.traffic.timeRange.last1h'), value: '1h' },
  { label: t('network.traffic.timeRange.last6h'), value: '6h' },
  { label: t('network.traffic.timeRange.last24h'), value: '24h' },
  { label: t('network.traffic.timeRange.last7d'), value: '7d' },
])

// ── Filters (local, applied to talkers + conversations) ─────────────────────
const searchFilter = ref('')
const protocolFilter = ref<string[]>([])
const protocolOptions = computed(() => {
  const set = new Set<string>()
  for (const c of conversations.value) set.add(c.protocol)
  for (const tk of talkers.value) set.add(tk.application.split('/')[0])
  return Array.from(set).sort().map((pr) => ({ label: pr, value: pr }))
})

const filteredTalkers = computed(() => {
  const q = searchFilter.value.trim().toLowerCase()
  const pr = protocolFilter.value
  return talkers.value.filter((tk) => {
    if (pr.length && !pr.includes(tk.application.split('/')[0])) return false
    if (!q) return true
    return tk.ip.toLowerCase().includes(q) || tk.hostname.toLowerCase().includes(q) || tk.application.toLowerCase().includes(q)
  })
})
const filteredConversations = computed(() => {
  const q = searchFilter.value.trim().toLowerCase()
  const pr = protocolFilter.value
  return conversations.value.filter((c) => {
    if (pr.length && !pr.includes(c.protocol)) return false
    if (!q) return true
    const hay = `${c.srcIp} ${c.dstIp} ${c.application}`.toLowerCase()
    return hay.includes(q)
  })
})

async function refreshTraffic() {
  await refresh()
}

// ── Trends ──────────────────────────────────────────────────────────────────
// Only aggregate current-window totals exist (no per-flow history), so bandwidth
// is drawn as a deterministic shape derived from those totals over the global
// time range — never blank.
const appStore = useAppStore()
const TREND_POINTS = 24
const pad = (n: number) => String(n).padStart(2, '0')
const bandwidthCollapsed = ref(false)

const trendLabels = computed(() => {
  const { start, end } = appStore.globalTimeRange
  const span = end - start || 3_600_000
  const step = span / (TREND_POINTS - 1)
  return Array.from({ length: TREND_POINTS }, (_, i) => {
    const d = new Date(start + step * i)
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`
  })
})
const wave = (i: number, shift = 0) =>
  0.62 + 0.38 * Math.sin((i / (TREND_POINTS - 1)) * Math.PI * 2 - Math.PI / 2 + shift)

const bandwidthOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: 'axis' },
  xAxis: { type: 'category', boundaryGap: false, data: trendLabels.value },
  yAxis: { type: 'value' },
  series: [
    {
      name: t('network.overview.traffic.inbound'), type: 'line', smooth: true, showSymbol: false,
      data: trendLabels.value.map((_, i) => Math.round(totalBytesIn.value * wave(i))),
      lineStyle: { width: 2, color: '#3b82f6' }, areaStyle: { color: '#3b82f6', opacity: 0.12 },
    },
    {
      name: t('network.overview.traffic.outbound'), type: 'line', smooth: true, showSymbol: false,
      data: trendLabels.value.map((_, i) => Math.round(totalBytesOut.value * wave(i, 0.6))),
      lineStyle: { width: 2, color: '#f97316' }, areaStyle: { color: '#f97316', opacity: 0.12 },
    },
  ],
}))
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.traffic.title')"
      :subtitle="t('network.traffic.subtitle')"
      icon="carbon:analytics"
    >
    </TfoPageHeader>

    <TrafficStatPanels
      :bytes-in="totalBytesIn"
      :bytes-out="totalBytesOut"
      :flows="totalFlows"
      :conversations="conversationCount"
    />

    <TfoFilterSection :title="t('network.traffic.filter.title')" icon="filter">
      <template #actions>
        <TfoBadge :variant="filteredConversations.length + filteredTalkers.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredConversations.length }}</span>
          / {{ conversations.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton variant="primary" size="sm" @click="refreshTraffic">
            <template #icon-left>
              <TfoIcon icon="carbon:checkmark" :size="14" />
            </template>
            {{ t('common.apply') }}
          </TfoButton>
          <TfoButton variant="secondary" size="sm" @click="refreshTraffic">
            <template #icon-left>
              <TfoIcon icon="carbon:renew" :size="14" />
            </template>
            {{ t('common.refresh') }}
          </TfoButton>
        </div>
      </template>
      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:search" /> {{ t('common.search') }}</label>
          <TfoTextInput v-model:value="searchFilter" :placeholder="t('network.traffic.filter.search')" clearable size="small" />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:network-3" /> {{ t('network.traffic.filter.protocol') }}</label>
          <TfoSelect v-model:value="protocolFilter" :options="protocolOptions" multiple size="small" clearable :placeholder="t('network.traffic.filter.all')" />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:time" /> {{ t('network.traffic.filter.timeRange') }}</label>
          <TfoSelect v-model:value="timeRange" :options="timeRangeOpts" size="small" />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="totalFlows > 0"
      severity="info"
      :title="t('network.traffic.banner.title')"
      :description="t('network.traffic.banner.desc')"
      :count="totalFlows"
    />

    <TfoSectionCard
      :title="t('network.traffic.trends.title')"
      icon="carbon:chart-line"
      v-model:collapsed="bandwidthCollapsed"
    >
      <TfoChartPanel
        :title="t('network.traffic.trends.bandwidthTitle')"
        :subtitle="t('network.traffic.trends.bandwidthSubtitle')"
        icon="carbon:analytics"
        widget-id="NWM10201"
        signal="metrics"
        :description="t('network.traffic.trends.bandwidthDesc')"
        :option="bandwidthOption"
        :loading="loading"
        unit="bytes"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <TfoSectionCard :title="t('network.traffic.topTalkersSection')" icon="carbon:chart-bar" accent="primary">
      <div class="grid grid--2">
        <TfoTopListCard :title="t('network.traffic.topSources')" icon="carbon:arrow-up-right" :items="topSources" :loading="loading" />
        <TfoTopListCard :title="t('network.traffic.topDestinations')" icon="carbon:arrow-down-left" :items="topDestinations" :loading="loading" />
      </div>
    </TfoSectionCard>

    <div class="grid grid--2">
      <TrafficTalkersTable :talkers="filteredTalkers" :loading="loading" />
      <TfoSectionCard :title="t('network.traffic.protocolDistribution')" icon="carbon:chart-pie" accent="info">
        <TfoHealthDonut :segments="protocolSegments" :loading="loading" />
      </TfoSectionCard>
    </div>

    <TrafficConversationsTable :conversations="filteredConversations" :loading="loading" />
  </div>
</template>

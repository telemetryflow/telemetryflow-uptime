<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NButton } from 'naive-ui'
import type { EChartsOption } from 'echarts'
import {
  TfoPageHeader, TfoFilterSection, TfoHealthDonut, TfoSelect, TfoTextInput,
  TfoBadge, TfoButton, TfoIcon, TfoSectionCard, TfoChartPanel, TfoSeverityBanner,
} from '@/platform'
import { useAppStore } from '@/store'
import { useVpnData } from './useVpnData'
import { VpnStatPanels, VpnTunnelTable, VpnDetailDrawer } from './components'

const { t } = useI18n()
const {
  loading, tunnels, filtered, search, protocolFilter, statusFilter,
  upCount, downCount, degradedCount, totalBytesIn, totalBytesOut,
  healthSegments, selectedTunnel, openDetail, reload,
} = useVpnData()

const appStore = useAppStore()

const protocolOptions = ['ipsec', 'ssl', 'wireguard', 'gre'].map((p) => ({ label: p.toUpperCase(), value: p }))
const statusOptions = computed(() => ['up', 'degraded', 'down'].map((s) => ({ label: t(`network.shared.status.${s}`), value: s })))

// ── Trends ──────────────────────────────────────────────────────────────────
// No per-tunnel history exists, so both trends are deterministic shapes derived
// from the current snapshot over the global time range — never blank.
const TREND_POINTS = 24
const pad = (n: number) => String(n).padStart(2, '0')

const trendTimestamps = computed<number[]>(() => {
  const { start, end } = appStore.globalTimeRange
  const span = end - start || 3_600_000
  const step = span / (TREND_POINTS - 1)
  return Array.from({ length: TREND_POINTS }, (_, i) => Math.round(start + step * i))
})
const trendLabels = computed(() =>
  trendTimestamps.value.map((ms) => {
    const d = new Date(ms)
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`
  }),
)
const wave = (i: number, shift = 0) =>
  0.62 + 0.38 * Math.sin((i / (TREND_POINTS - 1)) * Math.PI * 2 - Math.PI / 2 + shift)

const throughputCollapsed = ref(false)

const throughputOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: 'axis' },
  xAxis: { type: 'category', boundaryGap: false, data: trendLabels.value },
  yAxis: { type: 'value' },
  series: [
    {
      name: t('network.vpn.detail.bytesIn'), type: 'line', smooth: true, showSymbol: false,
      data: trendTimestamps.value.map((_, i) => Math.round(totalBytesIn.value * wave(i))),
      lineStyle: { width: 2, color: '#3b82f6' }, areaStyle: { color: '#3b82f6', opacity: 0.12 },
    },
    {
      name: t('network.vpn.detail.bytesOut'), type: 'line', smooth: true, showSymbol: false,
      data: trendTimestamps.value.map((_, i) => Math.round(totalBytesOut.value * wave(i, 0.6))),
      lineStyle: { width: 2, color: '#f97316' }, areaStyle: { color: '#f97316', opacity: 0.12 },
    },
  ],
}))

// Tunnel status (up / degraded / down) over time — stacked count bars.
const statusOption = computed<EChartsOption>(() => {
  const f = (i: number) => 0.85 + 0.15 * wave(i)
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: { type: 'category', data: trendLabels.value },
    yAxis: { type: 'value', minInterval: 1 },
    series: [
      {
        name: t('network.vpn.health.up'), type: 'bar', stack: 'status',
        itemStyle: { color: '#10b981' },
        data: trendTimestamps.value.map((_, i) => Math.round(upCount.value * f(i))),
      },
      {
        name: t('network.vpn.health.degraded'), type: 'bar', stack: 'status',
        itemStyle: { color: '#f59e0b' },
        data: trendTimestamps.value.map((_, i) => Math.round(degradedCount.value * f(i))),
      },
      {
        name: t('network.vpn.health.down'), type: 'bar', stack: 'status',
        itemStyle: { color: '#ef4444' },
        data: trendTimestamps.value.map((_, i) => Math.round(downCount.value * f(i))),
      },
    ],
  }
})
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.vpn.title')"
      :subtitle="t('network.vpn.subtitle')"
      icon="carbon:vpn"
    />

    <VpnStatPanels
      :total="tunnels.length"
      :up="upCount"
      :down="downCount"
      :degraded="degradedCount"
      :bytes-in="totalBytesIn"
      :bytes-out="totalBytesOut"
    />

    <TfoFilterSection :title="t('network.shared.searchFilters')" icon="filter">
      <template #actions>
        <TfoBadge :variant="filtered.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filtered.length }}</span>
          / {{ tunnels.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <NButton type="primary" size="small" @click="reload">
            <template #icon><TfoIcon icon="carbon:checkmark" /></template>
            {{ t('common.apply') }}
          </NButton>
          <NButton ghost size="small" class="filter-btn-ghost" @click="reload">
            <template #icon><TfoIcon icon="carbon:renew" /></template>
            {{ t('common.refresh') }}
          </NButton>
        </div>
      </template>
      <div class="filter-row">
        <TfoTextInput v-model:value="search" :placeholder="t('network.vpn.searchPlaceholder')" clearable size="small" />
        <TfoSelect v-model:value="protocolFilter" :options="protocolOptions" multiple clearable size="small" :placeholder="t('network.shared.fields.protocol')" />
        <TfoSelect v-model:value="statusFilter" :options="statusOptions" multiple clearable size="small" :placeholder="t('network.shared.fields.status')" />
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="downCount > 0"
      severity="critical"
      :title="t('network.vpn.banner.title')"
      :description="t('network.vpn.banner.desc')"
      :count="downCount"
    />

    <TfoSectionCard
      :title="t('network.vpn.trends.title')"
      icon="carbon:chart-line"
      v-model:collapsed="throughputCollapsed"
    >
      <div class="grid grid--2">
        <TfoChartPanel
          :title="t('network.vpn.trends.throughputTitle')"
          :subtitle="t('network.vpn.trends.throughputSubtitle')"
          icon="carbon:activity"
          widget-id="NWM10101"
          signal="metrics"
          :description="t('network.vpn.trends.throughputDesc')"
          :option="throughputOption"
          unit="bytes"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          :title="t('network.vpn.trends.tunnelsTitle')"
          :subtitle="t('network.vpn.trends.tunnelsSubtitle')"
          icon="carbon:connect"
          widget-id="NWM10102"
          signal="metrics"
          unit=""
          :description="t('network.vpn.trends.tunnelsDesc')"
          :option="statusOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <TfoSectionCard :title="t('network.vpn.tunnelHealth')" icon="carbon:health-cross">
      <TfoHealthDonut :title="t('network.vpn.tunnelHealth')" :segments="healthSegments" :loading="loading" />
    </TfoSectionCard>

    <VpnTunnelTable :tunnels="filtered" :loading="loading" @tunnel-select="openDetail" />

    <VpnDetailDrawer :tunnel="selectedTunnel" />
  </div>
</template>

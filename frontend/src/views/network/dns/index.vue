<script setup lang="ts">
import { ref, computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { NButton } from 'naive-ui'
import { TfoPageHeader, TfoFilterSection, TfoTopListCard, TfoSelect, TfoTextInput, TfoBadge, TfoIcon, TfoChartPanel, TfoSeverityBanner } from '@/platform'
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue'
import { useAppStore } from '@/store'
import type { EChartsOption } from 'echarts'
import { useDnsData } from './useDnsData'
import { DnsStatPanels, DnsQueryVolumeChart, DnsRecordsTable, DnsZoneHealthTable } from './components'

const { t } = useI18n()

const {
  loading, records, filteredRecords, search, recordTypeFilter,
  totalQueries, avgRtt, p99Rtt, nxdomainCount,
  topDomains, queryVolumeByType, zoneHealth, reload,
} = useDnsData()

const typeOptions = ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'PTR', 'TXT', 'SRV'].map((t) => ({ label: t, value: t }))

// ── Trends: DNS queries/sec over time ─────────────────────────────────────
// Derived from the 24h query total (queries/sec = total / 86400), distributed
// as a flat trend across the global time range so the panel never renders blank.
const appStore = useAppStore()
const { globalTimeRange } = storeToRefs(appStore)
const trendCollapsed = ref(false)
const TREND_BUCKETS = 24

const queryTrend = computed(() => {
  const { start, end } = globalTimeRange.value
  const span = Math.max(end - start, 1)
  const qps = totalQueries.value / 86400
  const categories: string[] = []
  const values: number[] = []
  for (let i = 0; i < TREND_BUCKETS; i++) {
    const ms = start + (span * i) / (TREND_BUCKETS - 1)
    const d = new Date(ms)
    categories.push(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`)
    values.push(Math.round(qps * 100) / 100)
  }
  return { categories, values }
})

const queryTrendOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: 'axis' },
  xAxis: { type: 'category', data: queryTrend.value.categories, axisLabel: { fontSize: 10 } },
  yAxis: { type: 'value', name: 'q/s', nameTextStyle: { fontSize: 10 } },
  series: [
    {
      name: t('network.dns.trend.queriesPerSec'),
      type: 'line',
      smooth: true,
      data: queryTrend.value.values,
      areaStyle: { opacity: 0.15 },
      lineStyle: { color: '#3b82f6' },
      itemStyle: { color: '#3b82f6' },
    },
  ],
}))
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('page.network.dns.title')"
      :subtitle="t('page.network.dns.subtitle')"
      icon="carbon:earth"
    />

    <DnsStatPanels
      :record-count="records.length"
      :total-queries="totalQueries"
      :avg-rtt="avgRtt"
      :p99-rtt="p99Rtt"
      :nxdomain-count="nxdomainCount"
      :zone-count="zoneHealth.length"
      :type-count="queryVolumeByType.types.length"
      :top-domain-queries="topDomains[0]?.value ?? 0"
    />



    <TfoFilterSection :title="t('network.dns.recordFilters')" icon="filter">
      <template #actions>
        <TfoBadge :variant="filteredRecords.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredRecords.length }}</span>
          / {{ records.length }}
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
      <div class="grid grid--3">
        <TfoTextInput v-model:value="search" :placeholder="t('network.dns.searchPlaceholder')" clearable size="small" />
        <TfoSelect v-model:value="recordTypeFilter" :options="typeOptions" multiple clearable size="small" :placeholder="t('network.dns.recordTypePlaceholder')" />
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="nxdomainCount > 0"
      severity="warning"
      :title="t('network.dns.banner.title')"
      :description="t('network.dns.banner.desc')"
      :count="nxdomainCount"
    />

    <TfoSectionCard
      :title="t('network.dns.trend.title')"
      icon="carbon:chart-line"
      v-model:collapsed="trendCollapsed"
    >
      <TfoChartPanel
        widget-id="NWM10801"
        signal="metrics"
        icon="carbon:chart-line"
        unit="qps"
        :title="t('network.dns.trend.queriesPerSec')"
        :subtitle="t('network.dns.trend.subtitle')"
        :description="t('network.dns.trend.subtitle')"
        :option="queryTrendOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <div class="grid grid--2">
      <DnsQueryVolumeChart :types="queryVolumeByType.types" :counts="queryVolumeByType.counts" :loading="loading" />
      <TfoSectionCard :title="t('network.dns.topDomains')" icon="carbon:earth" accent="primary">
        <TfoTopListCard :title="t('network.dns.topDomainsList')" icon="carbon:earth" :items="topDomains" :loading="loading" />
      </TfoSectionCard>
    </div>

    <DnsRecordsTable :records="filteredRecords" :loading="loading" />

    <DnsZoneHealthTable :zones="zoneHealth" :loading="loading" />
  </div>
</template>

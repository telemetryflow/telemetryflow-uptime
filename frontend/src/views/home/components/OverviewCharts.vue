<template>
  <div class="overview-charts">
    <TfoSectionCard
      :title="t('home.charts.sectionTitle')"
      icon="analytics"
      v-model:collapsed="chartsCollapsed"
    >
    <div class="grid grid--2" style="align-items:start">
      <TfoChartPanel v-model:chart-type="rrType" :title="t('home.charts.requestRate.title')" icon="analytics" :subtitle="t('home.charts.requestRate.subtitle')" :option="requestRateOption" unit="req/s" show-query-bar :query-collapsed="true" widget-id="HOM10005" signal="traces" :description="t('home.charts.requestRate.description')" :queries="requestRateQueries" :loading="rrLoading" />
      <TfoChartPanel v-model:chart-type="latType" :title="t('home.charts.latency.title')" icon="chart-line" :subtitle="t('home.charts.latency.subtitle')" :option="latencyOption" unit="ms" show-query-bar :query-collapsed="true" widget-id="HOM10006" signal="traces" :description="t('home.charts.latency.description')" :queries="latencyQueries" :loading="latLoading" />
    </div>
    <div class="grid grid--2" style="align-items:start; margin-top:16px">
      <TfoChartPanel v-model:chart-type="erType" :title="t('home.charts.errorRate.title')" icon="warning-alt" :subtitle="t('home.charts.errorRate.subtitle')" :option="errorRateOption" unit="%" show-query-bar :query-collapsed="true" widget-id="HOM10007" signal="traces" :description="t('home.charts.errorRate.description')" :queries="errorRateQueries" :loading="erLoading" />
      <TfoChartPanel :show-type-toggle="false" :title="t('home.charts.logDist.title')" icon="document" :subtitle="t('home.charts.logDist.subtitle')" :option="logDistOption" unit="count" show-query-bar :query-collapsed="true" widget-id="HOM10008" signal="logs" :description="t('home.charts.logDist.description')" :queries="logDistQueries" :loading="logLoading" />
    </div>
    </TfoSectionCard>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { storeToRefs } from 'pinia'
import TfoChartPanel from '@/platform/components/charts/TfoChartPanel.vue'
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue'
import type { ChartDisplayType } from '@/platform/components/charts/TfoChartTypeToggle.vue'
import type { QueryRow } from '@/platform/components/charts/TfoQueryEditor.vue'
import { SERIES_COLORS } from '@/platform/charts/chart-colors'
import { tfoTooltipContainer, tfoTooltipHtml } from '@/platform/utils/tfoEChartsTooltip'
import { useLayoutStore } from '@/platform/stores/layout'
import { useAppStore } from '@/store'
import { collectorClient } from '@/api/collector'
import { COLLECTOR_ENDPOINTS } from '@/config/collector'
import { logsApi } from '@/api/logs'
import { config } from '@/config'
import { generateRequestRateData, generateErrorRateData, generateLatencyData } from '@/mocks/home'
import type { EChartsOption } from 'echarts'
import { fmtAxisMs, fmtAxisNum, fmtAxisPct } from '@/utils/format'

const { t } = useI18n()
const chartsCollapsed = ref(false)
const layoutStore = useLayoutStore()
const { resolvedTheme } = storeToRefs(layoutStore)
const appStore = useAppStore()

interface GraphSeries { name: string; data: Array<[number, number]> }

const CHART_CACHE = { ttl: 30_000 }

const rrType = ref<ChartDisplayType>('area')
const latType = ref<ChartDisplayType>('bar')
const erType = ref<ChartDisplayType>('area')

const requestRateSeries = ref<GraphSeries[]>([])
const errorRateSeries = ref<GraphSeries[]>([])
const latencySeriesMap = ref<{ p50: GraphSeries | null; p75: GraphSeries | null; p90: GraphSeries | null; p95: GraphSeries | null; p99: GraphSeries | null; avg: GraphSeries | null }>({ p50: null, p75: null, p90: null, p95: null, p99: null, avg: null })
const logBySeverity = ref<Record<string, number>>({})
const rrLoading = ref(true)
const latLoading = ref(true)
const erLoading = ref(true)
const logLoading = ref(true)

function withTimeout(ms = 12000): AbortController {
  const ctrl = new AbortController()
  setTimeout(() => ctrl.abort(), ms)
  return ctrl
}

function isAbortError(err: unknown): boolean {
  const e = err as { code?: string; name?: string }
  return e?.code === 'ERR_CANCELED' || e?.name === 'CanceledError' || e?.name === 'AbortError'
}

async function fetchRequestRate() {
  const { start, end } = appStore.globalTimeRange
  rrLoading.value = true
  if (config.useMock) {
    requestRateSeries.value = generateRequestRateData().map((s) => ({ name: s.name, data: s.data }))
    rrLoading.value = false
    return
  }
  try {
    const resp = await collectorClient.getCached<any>(
      COLLECTOR_ENDPOINTS.TRACES_GRAPH,
      { params: { from: start, to: end, groupBy: 'service_name', aggregation: 'count' }, signal: withTimeout().signal },
      CHART_CACHE,
    )
    const data = resp?.data as any
    requestRateSeries.value = data?.data?.series ?? data?.series ?? []
  } catch (err) {
    if (!isAbortError(err)) console.error('[OverviewCharts] requestRate failed:', err)
  } finally {
    rrLoading.value = false
  }
}

async function fetchErrorRate() {
  const { start, end } = appStore.globalTimeRange
  erLoading.value = true
  if (config.useMock) {
    errorRateSeries.value = generateErrorRateData().map((s) => ({ name: s.name, data: s.data }))
    erLoading.value = false
    return
  }
  try {
    const resp = await collectorClient.getCached<any>(
      COLLECTOR_ENDPOINTS.TRACES_GRAPH,
      { params: { from: start, to: end, aggregation: 'error_rate' }, signal: withTimeout().signal },
      CHART_CACHE,
    )
    const data = resp?.data as any
    errorRateSeries.value = data?.data?.series ?? data?.series ?? []
  } catch (err) {
    if (!isAbortError(err)) console.error('[OverviewCharts] errorRate failed:', err)
  } finally {
    erLoading.value = false
  }
}

async function fetchLatency() {
  const { start, end } = appStore.globalTimeRange
  latLoading.value = true
  if (config.useMock) {
    const series: GraphSeries[] = generateLatencyData().map((s) => ({ name: s.name, data: s.data }))
    latencySeriesMap.value = {
      p50: series.find((s) => /p50/i.test(s.name)) ?? null,
      p75: series.find((s) => /p75/i.test(s.name)) ?? null,
      p90: series.find((s) => /p90/i.test(s.name)) ?? null,
      p95: series.find((s) => /p95/i.test(s.name)) ?? null,
      p99: series.find((s) => /p99/i.test(s.name)) ?? null,
      avg: series.find((s) => /avg/i.test(s.name)) ?? null,
    }
    latLoading.value = false
    return
  }
  try {
    const resp = await collectorClient.getCached<any>(
      COLLECTOR_ENDPOINTS.TRACES_GRAPH_LATENCY,
      { params: { from: start, to: end }, signal: withTimeout().signal },
      CHART_CACHE,
    )
    const data = resp?.data as any
    const series: GraphSeries[] = data?.data?.series ?? data?.series ?? []
    latencySeriesMap.value = {
      p50: series.find((s) => /p50|P50/i.test(s.name)) ?? null,
      p75: series.find((s) => /p75|P75/i.test(s.name)) ?? null,
      p90: series.find((s) => /p90|P90/i.test(s.name)) ?? null,
      p95: series.find((s) => /p95|P95/i.test(s.name)) ?? null,
      p99: series.find((s) => /p99|P99/i.test(s.name)) ?? null,
      avg: series.find((s) => /avg|AVG/i.test(s.name)) ?? null,
    }
  } catch (err) {
    if (!isAbortError(err)) console.error('[OverviewCharts] latency failed:', err)
  } finally {
    latLoading.value = false
  }
}

async function fetchLogDist() {
  const { start, end } = appStore.globalTimeRange
  logLoading.value = true
  try {
    const stats = await logsApi.getStats(start, end, withTimeout().signal, undefined, CHART_CACHE)
    logBySeverity.value = stats?.bySeverity ?? {}
  } catch (err) {
    if (!isAbortError(err)) console.error('[OverviewCharts] logDist failed:', err)
  } finally {
    logLoading.value = false
  }
}

function fetchAll() {
  void fetchRequestRate()
  void fetchErrorRate()
  void fetchLatency()
  void fetchLogDist()
}

let refreshTimer: ReturnType<typeof setInterval> | null = null
function startTimer() {
  if (refreshTimer) clearInterval(refreshTimer)
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(fetchAll, appStore.refreshInterval)
  }
}
onMounted(() => { fetchAll(); startTimer() })
onUnmounted(() => { if (refreshTimer) clearInterval(refreshTimer) })
watch(() => appStore.globalTimeRange, () => fetchAll())
watch(() => appStore.refreshInterval, () => startTimer())

const axisLineStyle = { lineStyle: { color: 'rgba(148,163,184,0.3)' } }
const splitLineStyle = { lineStyle: { color: 'rgba(148,163,184,0.1)' } }
const axisLabelStyle = { color: '#94a3b8', fontSize: 10 }

const requestRateOption = computed<EChartsOption>(() => {
  const series = requestRateSeries.value
  if (!series.length) return {}
  return {
    xAxis: { type: 'time', axisLine: axisLineStyle, axisLabel: { ...axisLabelStyle, formatter: (v: number) => { const d = new Date(v); return `${String(d.getHours()).padStart(2, '0')}:00` } } },
    yAxis: { type: 'value', splitLine: splitLineStyle, axisLabel: { ...axisLabelStyle, formatter: fmtAxisNum } },
    series: series.slice(0, 6).map((s, i) => ({
      name: s.name, type: rrType.value === 'bar' ? 'bar' : 'line', smooth: true,
      showSymbol: true, symbolSize: 5, symbol: 'circle',
      emphasis: { focus: 'series', itemStyle: { borderWidth: 2, borderColor: '#fff' } },
      data: s.data,
      lineStyle: { width: 2, color: SERIES_COLORS[i % SERIES_COLORS.length] },
      itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
      areaStyle: rrType.value === 'area' ? { opacity: 0.15 - i * 0.03 } : undefined,
    })),
  }
})
const requestRateQueries = computed<QueryRow[]>(() =>
  requestRateSeries.value.slice(0, 6).map((s, i) => ({ label: s.name, color: SERIES_COLORS[i % SERIES_COLORS.length] as string, query: `FETCH traces AGGREGATE count WHERE service="${s.name}"`, enabled: true }))
)
const LAT_DEFS: Array<{ key: keyof typeof latencySeriesMap.value; label: string; pct: number | null }> = [
  { key: 'p50', label: 'p50', pct: 50 }, { key: 'p75', label: 'p75', pct: 75 },
  { key: 'p90', label: 'p90', pct: 90 }, { key: 'p95', label: 'p95', pct: 95 },
  { key: 'p99', label: 'p99', pct: 99 }, { key: 'avg', label: 'avg', pct: null },
]
const latencyOption = computed<EChartsOption>(() => {
  const map = latencySeriesMap.value
  const hasData = LAT_DEFS.some((d) => map[d.key] !== null)
  if (!hasData) return {} as EChartsOption
  const makeSeries = (s: GraphSeries | null, label: string, i: number) => s ? {
    name: label, type: (latType.value === 'bar' ? 'bar' : 'line') as 'bar' | 'line', smooth: true,
    showSymbol: true, symbolSize: 6, symbol: 'circle', barGap: '10%', barCategoryGap: '30%',
    emphasis: { focus: 'series', itemStyle: { borderWidth: 2, borderColor: '#fff' } },
    data: s.data,
    lineStyle: { width: label === 'avg' ? 1.5 : 2, color: SERIES_COLORS[i], type: label === 'avg' ? ('dashed' as const) : ('solid' as const) },
    itemStyle: { color: SERIES_COLORS[i] },
  } : null
  return {
    xAxis: { type: 'time', axisLine: axisLineStyle, axisLabel: { ...axisLabelStyle, formatter: (v: number) => { const d = new Date(v); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` } } },
    yAxis: { type: 'value', splitLine: splitLineStyle, axisLabel: { ...axisLabelStyle, formatter: fmtAxisMs } },
    series: LAT_DEFS.map((d, i) => makeSeries(map[d.key], d.label, i)).filter((s): s is NonNullable<typeof s> => s !== null),
  } as EChartsOption
})
const latencyQueries = computed<QueryRow[]>(() => LAT_DEFS.map((d, i) => ({ label: d.label, color: SERIES_COLORS[i] as string, query: d.pct !== null ? `FETCH traces latency AGGREGATE percentile(duration, ${d.pct})` : 'FETCH traces latency AGGREGATE avg(duration)', enabled: true })))
const errorRateOption = computed<EChartsOption>(() => {
  const series = errorRateSeries.value; const s = series[0]; if (!s) return {}
  return {
    xAxis: { type: 'time', axisLine: axisLineStyle, axisLabel: { ...axisLabelStyle, formatter: (v: number) => { const d = new Date(v); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` } } },
    yAxis: { type: 'value', splitLine: splitLineStyle, axisLabel: { ...axisLabelStyle, formatter: fmtAxisPct } },
    series: [{ name: t('home.charts.errorRate.seriesName'), type: erType.value === 'bar' ? 'bar' : 'line', smooth: true, showSymbol: true, symbolSize: 4, symbol: 'circle', emphasis: { focus: 'series', itemStyle: { borderWidth: 2, borderColor: '#fff' } }, data: s.data, lineStyle: { color: '#ef4444', width: 2 }, areaStyle: erType.value === 'area' ? { color: 'rgba(239,68,68,0.15)' } : { color: 'rgba(239,68,68,0.08)' }, markLine: { symbol: 'none', data: [{ yAxis: 1, lineStyle: { color: '#f59e0b', type: 'dashed' as const }, label: { formatter: t('home.charts.errorRate.sloLabel') } }] } }],
  }
})
const errorRateQueries = computed<QueryRow[]>(() => [{ label: t('home.charts.errorRate.seriesName'), color: '#ef4444', query: 'FETCH traces AGGREGATE error_rate(*)', enabled: true }])
const SEV_COLORS: Record<string, string> = { INFO: '#3b82f6', DEBUG: '#06b6d4', WARN: '#f59e0b', WARNING: '#f59e0b', ERROR: '#ef4444', FATAL: '#7f1d1d', TRACE: '#64748b' }
const logDistOption = computed<EChartsOption>(() => {
  const bySev = logBySeverity.value
  const merged: Record<string, number> = {}
  for (const [k, v] of Object.entries(bySev)) { const key = k.toUpperCase(); merged[key] = (merged[key] ?? 0) + v }
  const entries = Object.entries(merged).filter(([, v]) => v > 0).map(([k, v]) => ({ value: v, name: k, itemStyle: { color: SEV_COLORS[k] ?? '#64748b' } }))
  if (!entries.length) return {}
  const total = entries.reduce((sum, e) => sum + e.value, 0)
  return {
    // TFO Component tooltip: same card design as the DOM TfoTooltip (dark card,
    // colored swatch, key:value rows) via the shared ECharts tooltip helper.
    tooltip: {
      trigger: 'item',
      ...tfoTooltipContainer(),
      confine: true,
      formatter: (p: unknown) => {
        const item = p as { name?: string; value?: number; percent?: number; color?: string }
        const value = Number(item.value ?? 0)
        const pct = item.percent ?? (total ? (value / total) * 100 : 0)
        return tfoTooltipHtml({
          title: item.name || '',
          subtitle: t('home.charts.logDist.tooltipSubtitle'),
          rows: [
            { label: t('home.charts.logDist.events'), value: value.toLocaleString('en-US'), swatch: item.color },
            { label: t('home.charts.logDist.share'), value: `${pct.toFixed(1)}%` },
          ],
        })
      },
    },
    series: [{ name: t('home.charts.logDist.seriesName'), type: 'pie', radius: ['42%', '68%'], center: ['50%', '42%'], avoidLabelOverlap: true, itemStyle: { borderRadius: 4, borderColor: 'transparent', borderWidth: 2 }, label: { show: true, position: 'outside', color: resolvedTheme.value === 'dark' ? '#cbd5e1' : '#334155', fontSize: 11, formatter: '{b}\n{d}%' }, labelLine: { show: true, length: 8, length2: 8, lineStyle: { color: resolvedTheme.value === 'dark' ? '#475569' : '#cbd5e1' } }, emphasis: { label: { show: true, fontSize: 13, fontWeight: 'bold', color: resolvedTheme.value === 'dark' ? '#f1f5f9' : '#0f172a' }, itemStyle: { shadowBlur: 10, shadowOffsetX: 0, shadowColor: 'rgba(0,0,0,0.3)' } }, data: entries }],
  }
})
const logDistQueries = computed<QueryRow[]>(() => {
  const seen = new Set<string>()
  return Object.keys(logBySeverity.value).map((k) => k.toUpperCase()).filter((k) => { if (seen.has(k)) return false; seen.add(k); return true }).map((k) => ({ label: k, color: SEV_COLORS[k] ?? '#64748b', query: `FETCH logs AGGREGATE count(*) BY severity_text WHERE severity_text="${k}"`, enabled: true }))
})
</script>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useOverviewStats } from '@/composables/useOverviewStats'
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue'

const { t } = useI18n()
const overviewStats = useOverviewStats()

type DeltaDirection = 'up' | 'down' | 'flat'
type TrendInfoLike = { trend: string; trendValue: string } | undefined

const fmtK = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : String(n))
const fmtMs = (n: number) => `${Math.round(n)}ms`
const fmtPct = (n: number) => `${n.toFixed(1)}%`

function toDelta(info: TrendInfoLike): { value: string | number; direction: DeltaDirection } {
  if (!info) return { value: '—', direction: 'flat' }
  return {
    value: info.trendValue,
    direction: info.trend === 'stable' ? 'flat' : (info.trend as DeltaDirection),
  }
}

const loading = computed(() => overviewStats.loading.value)

const totalMetrics = computed(() => overviewStats.totalMetrics.value)
const totalLogs = computed(() => overviewStats.totalLogs.value)
const totalTraces = computed(() => overviewStats.totalTraces.value)
const activeAlerts = computed(() => overviewStats.activeAlerts.value)
const serviceCount = computed(() => overviewStats.serviceCount.value)
const errorRate = computed(() => overviewStats.errorRate.value)
const avgLatency = computed(() => overviewStats.avgLatency.value)
const logErrors = computed(() => overviewStats.logErrors.value)

const metricsTrendInfo = computed(() => overviewStats.metricsTrendInfo.value)
const logsTrendInfo = computed(() => overviewStats.logsTrendInfo.value)
const tracesTrendInfo = computed(() => overviewStats.tracesTrendInfo.value)
const servicesTrendInfo = computed(() => overviewStats.servicesTrendInfo.value)
const errorRateTrendInfo = computed(() => overviewStats.errorRateTrendInfo.value)
const avgLatencyTrendInfo = computed(() => overviewStats.avgLatencyTrendInfo.value)
const logErrorsTrendInfo = computed(() => overviewStats.logErrorsTrendInfo.value)

const activeAlertsDelta = computed(() => ({
  value: activeAlerts.value > 0 ? `${activeAlerts.value}` : '0',
  direction: (activeAlerts.value > 0 ? 'up' : 'flat') as DeltaDirection,
}))
</script>

<template>
  <div v-if="loading" class="overview-stats-skeleton">
    <div class="grid grid--stats">
      <div v-for="n in 4" :key="'a' + n" class="stat-skeleton" />
    </div>
    <div class="grid grid--stats" style="margin-top: 16px">
      <div v-for="n in 4" :key="'b' + n" class="stat-skeleton" />
    </div>
  </div>

  <template v-else>
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('home.stats.totalMetrics')"
        :value="fmtK(totalMetrics)"
        icon="analytics"
        accent="primary"
        :delta="toDelta(metricsTrendInfo)"
        :delta-label="t('home.stats.vsPrevPeriod')"
      />
      <TfoStatCard
        :label="t('home.stats.logEvents')"
        :value="fmtK(totalLogs)"
        icon="document"
        accent="info"
        :delta="toDelta(logsTrendInfo)"
        :delta-label="t('home.stats.vsPrevPeriod')"
      />
      <TfoStatCard
        :label="t('home.stats.traces')"
        :value="fmtK(totalTraces)"
        icon="rule"
        accent="success"
        :delta="toDelta(tracesTrendInfo)"
        :delta-label="t('home.stats.vsPrevPeriod')"
      />
      <TfoStatCard
        :label="t('home.stats.activeAlerts')"
        :value="String(activeAlerts)"
        icon="warning-alt"
        accent="error"
        :delta="activeAlertsDelta"
        :delta-label="t('home.stats.firing')"
      />
    </div>

    <div class="grid grid--stats" style="margin-top: 16px">
      <TfoStatCard
        :label="t('home.stats.services')"
        :value="String(serviceCount)"
        icon="application"
        accent="primary"
        :delta="toDelta(servicesTrendInfo)"
        :delta-label="t('home.stats.vsPrevPeriod')"
      />
      <TfoStatCard
        :label="t('home.stats.errorRate')"
        :value="fmtPct(errorRate)"
        icon="warning"
        accent="warning"
        :delta="toDelta(errorRateTrendInfo)"
        :delta-label="t('home.stats.vsPrevPeriod')"
      />
      <TfoStatCard
        :label="t('home.stats.avgLatency')"
        :value="fmtMs(avgLatency)"
        icon="timer"
        accent="info"
        :delta="toDelta(avgLatencyTrendInfo)"
        :delta-label="t('home.stats.vsPrevPeriod')"
      />
      <TfoStatCard
        :label="t('home.stats.logErrors')"
        :value="fmtK(logErrors)"
        icon="warning-alt"
        accent="error"
        :delta="toDelta(logErrorsTrendInfo)"
        :delta-label="t('home.stats.vsPrevPeriod')"
      />
    </div>
  </template>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/home/components/OverviewStatPanels.scss"></style>

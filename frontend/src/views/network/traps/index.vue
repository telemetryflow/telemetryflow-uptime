<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { TfoPageHeader, TfoSeverityBanner, TfoSectionCard, TfoVolumeBars } from '@/platform'
import { SEVERITY_COLORS, SEVERITY_ORDER } from '@/views/network/shared/format'
import { useNetTrapsData } from './useNetTrapsData'
import { TrapsStatPanels, TrapsFilters, TrapsTable, TrapDetailDrawer } from './components'

const { t } = useI18n()
const {
  loading, traps, filtered,
  search, severityFilter, statusFilter, oidFilter, deviceFilter, deviceOptions,
  criticalUnacked, unackedCount, criticalCount, deviceCount,
  showDrawer, selectedTrap, openDrawer, acknowledge, fetchTraps,
} = useNetTrapsData()

// ── Trends ──────────────────────────────────────────────────────────────────
// Bucket the real trap timestamps into N time buckets and stack the per-bucket
// count by severity — SNMP traps received over time.
const TREND_BUCKETS = 24
const trendsCollapsed = ref(false)

const trapTrend = computed(() => {
  const rows = traps.value
    .map((row) => ({ ts: new Date(row.timestamp).getTime(), row }))
    .filter((r) => !Number.isNaN(r.ts))
  if (!rows.length) return { buckets: [] as Record<string, number>[], timestamps: [], start: 0, end: 0 }
  const times = rows.map((r) => r.ts)
  const minTs = Math.min(...times)
  const maxTs = Math.max(...times)
  const span = maxTs - minTs || 1
  const N = TREND_BUCKETS
  const buckets: Record<string, number>[] = Array.from({ length: N }, () => ({}))
  for (const { ts, row } of rows) {
    const idx = span > 1 ? Math.min(N - 1, Math.floor(((ts - minTs) / span) * N)) : 0
    buckets[idx][row.severity] = (buckets[idx][row.severity] ?? 0) + (row.count || 1)
  }
  const bucketSpan = span / N
  const timestamps = Array.from({ length: N }, (_, i) => Math.round(minTs + bucketSpan * (i + 0.5)))
  return { buckets, timestamps, start: minTs, end: maxTs }
})

const trapSegments = computed(() =>
  trapTrend.value.buckets.map((b) =>
    SEVERITY_ORDER.filter((s) => (b[s] ?? 0) > 0).map((s) => ({
      value: b[s],
      color: SEVERITY_COLORS[s],
      label: t(`network.traps.severity.${s}`),
    })),
  ),
)
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.traps.title')"
      :subtitle="t('network.traps.subtitle')"
      icon="carbon:event-warning"
    />

    <TrapsStatPanels
      :total="traps.length"
      :critical="criticalCount"
      :unacked="unackedCount"
      :devices="deviceCount"
    />

    <TrapsFilters
      v-model:search="search"
      v-model:severity="severityFilter"
      v-model:status="statusFilter"
      v-model:oid="oidFilter"
      v-model:device="deviceFilter"
      :device-options="deviceOptions"
      :result-count="filtered.length"
      :total-count="traps.length"
      @apply="fetchTraps"
      @refresh="fetchTraps"
    />

    <TfoSectionCard
      v-if="criticalUnacked > 0"
      :title="t('network.traps.banner.sectionTitle')"
      icon="carbon:warning-alt-filled"
      accent="error"
    >
      <TfoSeverityBanner
        severity="critical"
        :title="t('network.traps.banner.title')"
        :description="t('network.traps.banner.description')"
        :count="criticalUnacked"
      />
    </TfoSectionCard>

    <TfoSectionCard
      :title="t('network.traps.trends.title')"
      icon="carbon:chart-line"
      v-model:collapsed="trendsCollapsed"
    >
      <TfoVolumeBars
        :segments="trapSegments"
        :timestamps="trapTrend.timestamps"
        :axis-start-ms="trapTrend.start"
        :axis-end-ms="trapTrend.end"
        :unit-label="t('network.traps.trends.unit')"
        :width="960"
        :height="200"
      />
    </TfoSectionCard>

    <TrapsTable
      :data="filtered"
      :loading="loading"
      @view="openDrawer"
      @acknowledge="acknowledge"
    />

    <TrapDetailDrawer
      v-model:show="showDrawer"
      :trap="selectedTrap"
      @acknowledge="acknowledge"
    />
  </div>
</template>

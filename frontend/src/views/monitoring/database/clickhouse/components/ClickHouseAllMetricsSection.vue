<script setup lang="ts">
// ClickHouseAllMetricsSection — data-driven "All ClickHouse Metrics" grid.
//
// Unlike the curated ThroughputSection/MergeSection/… (which render a hardcoded
// set of registry GraphDefinitions), this section is driven entirely by the live
// metric-name list from the metrics store. Every collected `db.clickhouse.*`
// metric appears here — even those with no registry def — so the dashboard is no
// longer limited to the statically-curated panels.
//
// Reuses existing infrastructure only: metricsStore.getMetricNames for the list
// and TfoMetricGraph (useQueryPanel under the hood, the same primitive the
// Metrics Explorer + registry graphs use) for charting. Panels are viewport-lazy
// and paginated, so a 1,000+ metric catalog never mounts all charts at once.
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { NPagination } from 'naive-ui'
import { TfoInput, TfoEmptyState } from '@/platform'
import TfoMetricGraph from '@/platform/components/charts/TfoMetricGraph.vue'
import { useMetricsStore } from '@/store/metrics'

const props = defineProps<{ instanceId: string }>()

const { t } = useI18n()

const CLICKHOUSE_PREFIX = 'db.clickhouse.'
const PAGE_SIZE = 12

const metricsStore = useMetricsStore()
const search = ref('')
const page = ref(1)

onMounted(() => {
  if (metricsStore.metricNames.length === 0) {
    metricsStore.fetchMetricNames()
  }
})

// Every collected ClickHouse metric, sorted for stable ordering.
const clickhouseMetrics = computed(() =>
  metricsStore.metricNames
    .filter((n) => n.startsWith(CLICKHOUSE_PREFIX))
    .slice()
    .sort((a, b) => a.localeCompare(b)),
)

const filtered = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return clickhouseMetrics.value
  return clickhouseMetrics.value.filter((n) => n.toLowerCase().includes(q))
})

const totalPages = computed(() =>
  Math.max(1, Math.ceil(filtered.value.length / PAGE_SIZE)),
)

// Reset to page 1 on a new search; clamp if the filtered set shrinks below page.
watch(search, () => {
  page.value = 1
})
watch(totalPages, (tp) => {
  if (page.value > tp) page.value = tp
})

const pagedMetrics = computed(() => {
  const start = (page.value - 1) * PAGE_SIZE
  return filtered.value.slice(start, start + PAGE_SIZE)
})

// Display title = metric name minus the `db.clickhouse.` prefix (shorter, readable).
function shortTitle(name: string): string {
  return name.slice(CLICKHOUSE_PREFIX.length)
}
</script>

<template>
  <div class="ch-all-metrics">
    <div class="ch-all-metrics__toolbar">
      <TfoInput
        v-model="search"
        class="ch-all-metrics__search"
        icon="carbon:search"
        :placeholder="t('monitoring.database.clickhouse.allMetrics.searchPlaceholder')"
      />
      <span class="ch-all-metrics__count">
        {{ t('monitoring.database.clickhouse.allMetrics.metricCount', { n: filtered.length }, filtered.length) }}
      </span>
    </div>

    <TfoEmptyState
      v-if="filtered.length === 0"
      icon="carbon:chart-line"
      :title="t('monitoring.database.clickhouse.allMetrics.emptyTitle')"
      :body="t('monitoring.database.clickhouse.allMetrics.emptyBody')"
    />

    <template v-else>
      <div class="charts-grid-3">
        <TfoMetricGraph
          v-for="name in pagedMetrics"
          :key="name"
          :metric-name="name"
          :title="shortTitle(name)"
          :instance-id="props.instanceId"
          :height="240"
        />
      </div>

      <div
        v-if="totalPages > 1"
        class="ch-all-metrics__pager"
      >
        <NPagination
          v-model:page="page"
          :page-count="totalPages"
          :page-slot="7"
        />
      </div>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/clickhouse/components/ClickHouseAllMetricsSection.scss"></style>

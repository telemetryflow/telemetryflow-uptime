<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NCard,
  NGrid,
  NGridItem,
  NSpace,
  NProgress,
  NSpin,
  NStatistic,
  useMessage,
} from 'naive-ui'
import { TfoIcon, TfoChartPanel, TfoSectionCard } from '@/platform'
import { useGraphFromRegistry } from '@/composables/useGraphFromRegistry'
import type { EChartsOption } from 'echarts'
import { mariaDBMonitoringApi } from '@/api/db-monitoring-mariadb'
import type { QueryCacheMetrics } from '@/types/db-monitoring-mariadb'

interface Props {
  instanceId: string
  timeRange?: { from: Date; to: Date }
  refreshKey?: number
}

const props = defineProps<Props>()
const { t } = useI18n()
const message = useMessage()

const loading = ref(false)
const metrics = ref<QueryCacheMetrics | null>(null)

const graph = useGraphFromRegistry('DBM10041', { instanceId: props.instanceId })

const option = computed<EChartsOption>(() => ({
  xAxis: { type: 'time' as const },
  yAxis: { type: 'value' as const },
  series: graph.series.value.map(s => ({
    type: graph.definition.chartType === 'bar' ? ('bar' as const) : ('line' as const),
    name: s.name,
    data: s.data,
    itemStyle: s.color ? { color: s.color } : undefined,
  })),
}))

const hitRatioColor = computed(() => {
  if (!metrics.value) return undefined
  const ratio = metrics.value.hitRatio
  if (ratio >= 0.8) return 'success'
  if (ratio >= 0.6) return 'warning'
  return 'error'
})

const fragmentationColor = computed(() => {
  if (!metrics.value) return undefined
  const frag = metrics.value.fragmentation
  if (frag <= 0.1) return 'success'
  if (frag <= 0.2) return 'warning'
  return 'error'
})

const memoryUtilizationColor = computed(() => {
  if (!metrics.value) return undefined
  const util = metrics.value.memoryUtilization
  if (util <= 0.7) return 'success'
  if (util <= 0.85) return 'warning'
  return 'error'
})

async function fetchMetrics() {
  if (!props.instanceId) return
  loading.value = true
  try {
    const response = await mariaDBMonitoringApi.getQueryCacheMetrics(
      props.instanceId,
      props.timeRange
        ? { from: props.timeRange.from.toISOString(), to: props.timeRange.to.toISOString() }
        : undefined,
    )
    metrics.value = response
  } catch (error) {
    console.error('Failed to fetch query cache metrics:', error)
    message.error(t('monitoring.database.mysql.queryCache.loadError'))
  } finally {
    loading.value = false
  }
}

onMounted(() => { fetchMetrics() })
watch(() => props.refreshKey, () => { fetchMetrics() })
watch(() => props.timeRange, () => { fetchMetrics() })
const collapsed = ref(false)
</script>

<template>
  <TfoSectionCard :title="t('monitoring.database.mysql.queryCache.title')" icon="carbon:data-base" v-model:collapsed="collapsed">
    <div style="margin-bottom: 16px;">
      <TfoChartPanel
        widget-id="DBM10041"
        signal="metrics"
        :title="graph.definition.title"
        :subtitle="graph.definition.description"
        :unit="graph.definition.unit"
        icon="carbon:chart-line"
        :option="option"
        :description="graph.definition.title"
        show-query-bar
        :query-collapsed="true"
        :loading="graph.loading.value"
      />
    </div>
    <NSpin :show="loading" size="small">
      <template v-if="metrics">
        <NGrid :cols="3" :x-gap="12" :y-gap="12">
          <NGridItem>
            <NSpace vertical>
              <div class="text-sm text-gray-500">{{ t('monitoring.database.mysql.queryCache.hitRatio') }}</div>
              <NProgress type="line" :percentage="metrics.hitRatio * 100" :color="hitRatioColor" :show-indicator="false" :height="8" />
              <div class="text-2xl font-semibold">{{ (metrics.hitRatio * 100).toFixed(1) }}%</div>
              <div class="text-xs text-gray-400">{{ t('monitoring.database.shared.higherIsBetter') }}</div>
            </NSpace>
          </NGridItem>
          <NGridItem>
            <NSpace vertical>
              <div class="text-sm text-gray-500">{{ t('monitoring.database.mysql.queryCache.fragmentation') }}</div>
              <NProgress type="line" :percentage="metrics.fragmentation * 100" :color="fragmentationColor" :show-indicator="false" :height="8" />
              <div class="text-2xl font-semibold">{{ (metrics.fragmentation * 100).toFixed(1) }}%</div>
              <div class="text-xs text-gray-400">{{ t('monitoring.database.shared.lowerIsBetter') }}</div>
            </NSpace>
          </NGridItem>
          <NGridItem>
            <NSpace vertical>
              <div class="text-sm text-gray-500">{{ t('monitoring.database.mysql.queryCache.memoryUtilization') }}</div>
              <NProgress type="line" :percentage="metrics.memoryUtilization * 100" :color="memoryUtilizationColor" :show-indicator="false" :height="8" />
              <div class="text-2xl font-semibold">{{ (metrics.memoryUtilization * 100).toFixed(1) }}%</div>
              <div class="text-xs text-gray-400">{{ t('monitoring.database.mysql.queryCache.bytesFree', { n: metrics.freeMemory.toLocaleString() }) }}</div>
            </NSpace>
          </NGridItem>
        </NGrid>

        <NGrid :cols="4" :x-gap="12" :y-gap="12" class="mt-4">
          <NStatistic :label="t('monitoring.database.mysql.queryCache.queriesInCache')" :value="metrics.queriesInCache" />
          <NStatistic :label="t('monitoring.database.mysql.queryCache.freeMemory')" :value="`${(metrics.freeMemory / 1024 / 1024).toFixed(1)} MB`" />
          <NStatistic :label="t('monitoring.database.mysql.queryCache.lowMemPrunes')" :value="metrics.lowmemPrunes.toFixed(1)" suffix="/min" />
          <NGridItem>
            <div class="text-sm text-gray-500">{{ t('monitoring.database.mysql.queryCache.cacheStatus') }}</div>
            <div class="flex items-center gap-2">
              <TfoIcon icon="carbon:chart-relationship" />
              <span class="font-semibold">{{ metrics.hitRatio > 0.5 ? t('monitoring.database.mysql.queryCache.effective') : t('monitoring.database.mysql.queryCache.ineffective') }}</span>
            </div>
          </NGridItem>
        </NGrid>
      </template>

      <div v-else class="text-center text-gray-400 py-4">
        {{ t('monitoring.database.mysql.queryCache.noData') }}
      </div>
    </NSpin>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mysql/components/QueryCacheSection.scss"></style>

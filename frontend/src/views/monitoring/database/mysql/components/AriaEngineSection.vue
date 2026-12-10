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
import type { AriaMetrics } from '@/types/db-monitoring-mariadb'

interface Props {
  instanceId: string
  timeRange?: { from: Date; to: Date }
  refreshKey?: number
}

const props = defineProps<Props>()
const { t } = useI18n()
const message = useMessage()

const loading = ref(false)
const metrics = ref<AriaMetrics | null>(null)

const graph = useGraphFromRegistry('DBM10042', { instanceId: props.instanceId })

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

const pagecacheHitRatioColor = computed(() => {
  if (!metrics.value) return undefined
  const ratio = metrics.value.pagecacheHitRatio
  if (ratio >= 0.98) return 'success'
  if (ratio >= 0.95) return 'warning'
  return 'error'
})

const totalBlocks = computed(() => {
  if (!metrics.value) return 0
  return metrics.value.blocksUsed + metrics.value.blocksUnused
})

const blocksUsedPercentage = computed(() => {
  if (!metrics.value || totalBlocks.value === 0) return 0
  return (metrics.value.blocksUsed / totalBlocks.value) * 100
})

async function fetchMetrics() {
  if (!props.instanceId) return
  loading.value = true
  try {
    const response = await mariaDBMonitoringApi.getAriaMetrics(
      props.instanceId,
      props.timeRange
        ? { from: props.timeRange.from.toISOString(), to: props.timeRange.to.toISOString() }
        : undefined,
    )
    metrics.value = response
  } catch (error) {
    console.error('Failed to fetch Aria metrics:', error)
    message.error(t('monitoring.database.mysql.aria.loadError'))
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
  <TfoSectionCard :title="t('monitoring.database.mysql.aria.title')" icon="carbon:db2-database" v-model:collapsed="collapsed">
    <div style="margin-bottom: 16px;">
      <TfoChartPanel
        widget-id="DBM10042"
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
        <NGrid :cols="2" :x-gap="12" :y-gap="12">
          <NGridItem>
            <NSpace vertical>
              <div class="text-sm text-gray-500">{{ t('monitoring.database.mysql.aria.pagecacheHitRatio') }}</div>
              <NProgress
                type="line"
                :percentage="metrics.pagecacheHitRatio * 100"
                :color="pagecacheHitRatioColor"
                :show-indicator="false"
                :height="8"
              />
              <div class="text-2xl font-semibold">{{ (metrics.pagecacheHitRatio * 100).toFixed(2) }}%</div>
              <div class="text-xs text-gray-400">{{ t('monitoring.database.mysql.aria.target95') }}</div>
            </NSpace>
          </NGridItem>
          <NGridItem>
            <NSpace vertical>
              <div class="text-sm text-gray-500">{{ t('monitoring.database.mysql.aria.pagecacheBlocksUsage') }}</div>
              <NProgress
                type="line"
                :percentage="blocksUsedPercentage"
                :color="blocksUsedPercentage > 85 ? 'warning' : 'success'"
                :show-indicator="false"
                :height="8"
              />
              <div class="text-2xl font-semibold">{{ metrics.blocksUsed.toLocaleString() }} / {{ totalBlocks.toLocaleString() }}</div>
              <div class="text-xs text-gray-400">{{ t('monitoring.database.mysql.aria.unused', { n: metrics.blocksUnused.toLocaleString() }) }}</div>
            </NSpace>
          </NGridItem>
        </NGrid>

        <NGrid :cols="4" :x-gap="12" :y-gap="12" class="mt-4">
          <NStatistic :label="t('monitoring.database.mysql.aria.blocksNotFlushed')" :value="metrics.blocksNotFlushed.toLocaleString()">
            <template #suffix><TfoIcon icon="carbon:warning" color="var(--color-warning)" /></template>
          </NStatistic>
          <NStatistic :label="t('monitoring.database.mysql.aria.readRequests')" :value="(metrics.readRequests / 1000000).toFixed(2) + 'M'" />
          <NStatistic :label="t('monitoring.database.mysql.aria.pagecacheReads')" :value="(metrics.reads / 1000).toFixed(1) + 'K'" />
          <NStatistic :label="t('monitoring.database.mysql.aria.writeRequests')" :value="(metrics.writeRequests / 1000).toFixed(1) + 'K'" />
        </NGrid>

        <NGrid :cols="2" :x-gap="12" :y-gap="12" class="mt-4">
          <NGridItem>
            <div class="text-sm text-gray-500 mb-2">{{ t('monitoring.database.mysql.aria.readPerformance') }}</div>
            <div class="flex items-center gap-4">
              <div class="flex-1">
                <div class="text-xs text-gray-400">{{ t('monitoring.database.mysql.aria.cacheMissRate') }}</div>
                <div class="text-lg font-semibold">{{ ((1 - metrics.pagecacheHitRatio) * 100).toFixed(2) }}%</div>
              </div>
              <div class="flex-1">
                <div class="text-xs text-gray-400">{{ t('monitoring.database.mysql.aria.readsPerRequest') }}</div>
                <div class="text-lg font-semibold">{{ (metrics.reads / metrics.readRequests).toFixed(2) }}</div>
              </div>
            </div>
          </NGridItem>
          <NGridItem>
            <div class="text-sm text-gray-500 mb-2">{{ t('monitoring.database.mysql.aria.writeActivity') }}</div>
            <div class="flex items-center gap-4">
              <div class="flex-1">
                <div class="text-xs text-gray-400">{{ t('monitoring.database.mysql.aria.writeRequests') }}</div>
                <div class="text-lg font-semibold">{{ metrics.writeRequests.toLocaleString() }}</div>
              </div>
              <div class="flex-1">
                <div class="text-xs text-gray-400">{{ t('monitoring.database.mysql.aria.writes') }}</div>
                <div class="text-lg font-semibold">{{ metrics.writes.toLocaleString() }}</div>
              </div>
            </div>
          </NGridItem>
        </NGrid>
      </template>

      <div v-else class="text-center text-gray-400 py-4">
        {{ t('monitoring.database.mysql.aria.noData') }}
      </div>
    </NSpin>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mysql/components/AriaEngineSection.scss"></style>

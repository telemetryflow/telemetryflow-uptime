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
import type { ThreadPoolMetrics } from '@/types/db-monitoring-mariadb'

interface Props {
  instanceId: string
  timeRange?: { from: Date; to: Date }
  refreshKey?: number
}

const props = defineProps<Props>()
const { t } = useI18n()
const message = useMessage()

const loading = ref(false)
const metrics = ref<ThreadPoolMetrics | null>(null)

const GRAPH_IDS = ['DBM11015', 'DBM11016']
const graphs = GRAPH_IDS.map(id => useGraphFromRegistry(id, { instanceId: props.instanceId }))

const options = computed<EChartsOption[]>(() =>
  graphs.map(g => ({
    xAxis: { type: 'time' as const },
    yAxis: { type: 'value' as const },
    series: g.series.value.map(s => ({
      type: g.definition.chartType === 'bar' ? ('bar' as const) : ('line' as const),
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
    })),
  }))
)

const utilizationColor = computed(() => {
  if (!metrics.value) return undefined
  const util = metrics.value.utilization
  if (util <= 0.7) return 'success'
  if (util <= 0.9) return 'warning'
  return 'error'
})

const hasOverflows = computed(() => metrics.value && metrics.value.overflows > 0)

async function fetchMetrics() {
  if (!props.instanceId) return
  loading.value = true
  try {
    const response = await mariaDBMonitoringApi.getThreadPoolMetrics(
      props.instanceId,
      props.timeRange
        ? { from: props.timeRange.from.toISOString(), to: props.timeRange.to.toISOString() }
        : undefined,
    )
    metrics.value = response
  } catch (error) {
    console.error('Failed to fetch thread pool metrics:', error)
    message.error(t('monitoring.database.mysql.threadPool.loadError'))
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
  <TfoSectionCard :title="t('monitoring.database.mysql.threadPool.title')" icon="carbon:tree-view" v-model:collapsed="collapsed">
    <div class="charts-grid-2" style="margin-bottom: 16px;">
      <TfoChartPanel
        v-for="(g, i) in graphs"
        :key="GRAPH_IDS[i]"
        :widget-id="GRAPH_IDS[i]"
        signal="metrics"
        :title="g.definition.title"
        :subtitle="g.definition.description"
        :unit="g.definition.unit"
        icon="carbon:chart-line"
        :option="options[i]"
        :description="g.definition.title"
        show-query-bar
        :query-collapsed="true"
        :loading="g.loading.value"
      />
    </div>
    <NSpin :show="loading" size="small">
      <template v-if="metrics">
        <NGrid :cols="3" :x-gap="12" :y-gap="12">
          <NGridItem>
            <NSpace vertical>
              <div class="text-sm text-gray-500">{{ t('monitoring.database.mysql.threadPool.totalThreads') }}</div>
              <div class="text-2xl font-semibold">{{ metrics.threads }}</div>
              <div class="text-xs text-gray-400">{{ t('monitoring.database.mysql.threadPool.nActive', { n: metrics.activeThreads }) }}</div>
            </NSpace>
          </NGridItem>
          <NGridItem>
            <NSpace vertical>
              <div class="text-sm text-gray-500">{{ t('monitoring.database.mysql.threadPool.poolUtilization') }}</div>
              <NProgress
                type="line"
                :percentage="metrics.utilization * 100"
                :color="utilizationColor"
                :show-indicator="false"
                :height="8"
              />
              <div class="text-2xl font-semibold">{{ (metrics.utilization * 100).toFixed(1) }}%</div>
              <div class="text-xs text-gray-400">{{ t('monitoring.database.mysql.threadPool.nIdle', { n: metrics.idleThreads }) }}</div>
            </NSpace>
          </NGridItem>
          <NGridItem>
            <NSpace vertical>
              <div class="text-sm text-gray-500">{{ t('monitoring.database.mysql.threadPool.queueDepth') }}</div>
              <div class="text-2xl font-semibold">{{ metrics.queues }}</div>
              <div class="text-xs" :class="metrics.queues > 10 ? 'text-orange-500' : 'text-green-500'">
                {{ metrics.queues > 10 ? t('monitoring.database.shared.high') : t('monitoring.database.shared.normal') }}
              </div>
            </NSpace>
          </NGridItem>
        </NGrid>

        <NGrid :cols="4" :x-gap="12" :y-gap="12" class="mt-4">
          <NStatistic :label="t('monitoring.database.mysql.threadPool.activeThreads')" :value="metrics.activeThreads">
            <template #suffix><TfoIcon icon="carbon:chart-areaspline" /></template>
          </NStatistic>
          <NStatistic :label="t('monitoring.database.mysql.threadPool.idleThreads')" :value="metrics.idleThreads">
            <template #suffix><TfoIcon icon="carbon:chart-interactive" /></template>
          </NStatistic>
          <NStatistic :label="t('monitoring.database.mysql.threadPool.overflowsMin')" :value="metrics.overflows.toFixed(1)">
            <template #suffix>
              <TfoIcon v-if="hasOverflows" icon="carbon:warning-alt" color="var(--color-error)" />
              <TfoIcon v-else icon="carbon:checkmark-filled" color="var(--color-success)" />
            </template>
          </NStatistic>
          <NStatistic :label="t('monitoring.database.mysql.threadPool.waitsMin')" :value="metrics.waits.toFixed(0)" />
        </NGrid>

        <div v-if="hasOverflows" class="mt-4 p-3 bg-orange-50 [data-tfo-theme='dark']:bg-orange-900/20 rounded">
          <div class="flex items-start gap-2">
            <TfoIcon icon="carbon:warning-alt" color="var(--color-warning)" />
            <div>
              <div class="font-semibold text-orange-700 [data-tfo-theme='dark']:text-orange-300">{{ t('monitoring.database.mysql.threadPool.overflowsTitle') }}</div>
              <div class="text-sm text-orange-600 [data-tfo-theme='dark']:text-orange-400 mt-1">
                {{ t('monitoring.database.mysql.threadPool.overflowsText1') }}
                <code class="bg-orange-100 [data-tfo-theme='dark']:bg-orange-900 px-1 rounded">thread_pool_size</code>
                {{ t('monitoring.database.mysql.threadPool.and') }} <code class="bg-orange-100 [data-tfo-theme='dark']:bg-orange-900 px-1 rounded">thread_pool_max_threads</code>.
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="metrics.utilization > 0.9" class="mt-4 p-3 bg-yellow-50 [data-tfo-theme='dark']:bg-yellow-900/20 rounded">
          <div class="flex items-start gap-2">
            <TfoIcon icon="carbon:warning-filled" color="var(--color-warning)" />
            <div>
              <div class="font-semibold text-yellow-700 [data-tfo-theme='dark']:text-yellow-300">{{ t('monitoring.database.mysql.threadPool.highUtilTitle') }}</div>
              <div class="text-sm text-yellow-600 [data-tfo-theme='dark']:text-yellow-400 mt-1">
                {{ t('monitoring.database.mysql.threadPool.highUtilText') }}
              </div>
            </div>
          </div>
        </div>
      </template>

      <div v-else class="text-center text-gray-400 py-4">
        {{ t('monitoring.database.mysql.threadPool.noData') }}
      </div>
    </NSpin>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mysql/components/ThreadPoolSection.scss"></style>

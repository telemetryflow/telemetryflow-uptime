<script setup lang="ts">
import { computed } from 'vue'
import { TfoChartPanel } from '@/platform'
import { useGraphFromRegistry } from '@/composables/useGraphFromRegistry'
import type { EChartsOption } from 'echarts'

const props = defineProps<{ instanceId?: string }>()

const graph = useGraphFromRegistry('DBM10111', { instanceId: props.instanceId })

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
</script>

<template>
  <TfoChartPanel
    widget-id="DBM10111"
    signal="metrics"
    :title="graph.definition.title"
    :subtitle="graph.definition.description"
    :unit="graph.definition.unit"
    icon="carbon:chart-heatmap"
    :option="option"
    :description="graph.definition.title"
    show-query-bar
    :query-collapsed="true"
    :loading="graph.loading.value"
  />
</template>

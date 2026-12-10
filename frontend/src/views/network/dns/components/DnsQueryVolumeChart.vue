<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { EChartsOption } from 'echarts'
import { TfoChartPanel } from '@/platform'
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue'

interface Props {
  types: string[]
  counts: number[]
  loading?: boolean
}
const props = withDefaults(defineProps<Props>(), { loading: false })

const { t } = useI18n()
const collapsed = ref(false)

const option = computed<EChartsOption>(() => ({
  tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
  xAxis: { type: 'value', splitLine: { lineStyle: { opacity: 0.2 } } },
  yAxis: { type: 'category', data: [...props.types].reverse(), axisLabel: { fontWeight: 600 } },
  series: [
    {
      type: 'bar',
      data: [...props.counts].reverse(),
      itemStyle: { color: '#3b82f6', borderRadius: [0, 4, 4, 0] },
      barMaxWidth: 22,
      label: { show: true, position: 'right', fontSize: 11 },
    },
  ],
}))
</script>

<template>
  <TfoSectionCard
    :title="t('network.dns.chart.title')"
    icon="carbon:chart-bar"
    v-model:collapsed="collapsed"
  >
    <TfoChartPanel
      :title="t('network.dns.chart.title')"
      :subtitle="t('network.dns.chart.subtitle')"
      icon="carbon:chart-bar"
      widget-id="NWM10802"
      signal="metrics"
      unit=""
      :description="t('network.dns.chart.desc')"
      :option="option"
      :loading="loading"
      show-query-bar
      :query-collapsed="true"
    />
  </TfoSectionCard>
</template>

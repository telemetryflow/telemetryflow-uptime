<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { computed } from 'vue'
import { TfoChartPanel, TfoSectionCard } from '@/platform'
import { useGraphFromRegistry } from '@/composables/useGraphFromRegistry'
import type { EChartsOption } from 'echarts'

const props = defineProps<{ instanceId: string }>()

const GRAPH_IDS = ['DBM10119', 'DBM10120', 'DBM10121']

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
const collapsed = ref(false)
const { t } = useI18n()
</script>

<template>
  <TfoSectionCard :title="t('monitoring.database.section.pgReplication')" icon="carbon:replicate" v-model:collapsed="collapsed">
  <div class="charts-grid-2">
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
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/postgresql/components/ReplicationSection.scss"></style>

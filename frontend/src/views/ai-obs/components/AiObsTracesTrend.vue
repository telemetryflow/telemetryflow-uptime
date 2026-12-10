<script setup lang="ts">
/**
 * AiObsTracesTrend — trace-volume-over-time chart for the AI-Observability
 * traces list (widget-id LLM10002). Buckets the loaded traces by their start
 * time into a time-series line, wrapped in exactly ONE TfoSectionCard.
 *
 * All derived from the REAL `traces` array (no fabrication). Empty set falls
 * back to TfoEmptyState.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { LlmTrace } from "@/api/ai-obs";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  traces: LlmTrace[];
  loading?: boolean;
}>();

const BUCKET_COUNT = 48;

const hasData = computed(() => props.traces.length > 0);

// Bucket trace count over the observed time window into evenly-spaced buckets.
const points = computed<[number, number][]>(() => {
  const traces = props.traces;
  if (!traces.length) return [];
  let min = Infinity;
  let max = -Infinity;
  for (const tr of traces) {
    if (tr.startTime < min) min = tr.startTime;
    if (tr.startTime > max) max = tr.startTime;
  }
  if (!isFinite(min) || !isFinite(max)) return [];
  const span = Math.max(1, max - min);
  const step = span / BUCKET_COUNT;
  const counts = new Array<number>(BUCKET_COUNT + 1).fill(0);
  for (const tr of traces) {
    const idx = Math.min(BUCKET_COUNT, Math.floor((tr.startTime - min) / step));
    counts[idx] += 1;
  }
  return counts.map((c, i) => [Math.round(min + i * step), c]);
});

const option = computed<EChartsOption>(() => ({
  tooltip: {
    trigger: "axis",
    axisPointer: { type: "line" },
  },
  xAxis: { type: "time" },
  yAxis: { type: "value", minInterval: 1 },
  series: [
    {
      name: t("aiObs.tracesTrend.seriesName"),
      type: "line",
      smooth: true,
      showSymbol: false,
      areaStyle: { opacity: 0.15 },
      itemStyle: { color: SERIES_COLORS[0] },
      lineStyle: { color: SERIES_COLORS[0] },
      connectNulls: true,
      data: points.value,
    },
  ],
}));
</script>

<template>
  <TfoSectionCard
    :title="t('aiObs.tracesTrend.title')"
    icon="carbon:chart-line"
  >
    <template #actions>
      <span v-if="hasData" class="tfo-badge is-info">{{
        t("aiObs.tracesTrend.count", { n: props.traces.length })
      }}</span>
    </template>

    <TfoChartPanel
      widget-id="LLM10002"
      signal="traces"
      icon="carbon:chart-line"
      unit="count"
      :title="t('aiObs.tracesTrend.chartTitle')"
      :subtitle="t('aiObs.tracesTrend.chartSubtitle')"
      :description="t('aiObs.tracesTrend.description')"
      :option="option"
      :loading="props.loading"
      show-query-bar
      :query-collapsed="true"
    />
  </TfoSectionCard>
</template>

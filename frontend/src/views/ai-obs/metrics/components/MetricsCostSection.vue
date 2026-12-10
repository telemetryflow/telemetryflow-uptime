<script setup lang="ts">
/**
 * MetricsCostSection — LLM cost over time (LLM10022) + prompt-vs-completion
 * token usage (LLM10023, stacked). ONE TfoSectionCard, 2-column grid.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { AiObsTimeseriesBucket } from "@/api/ai-obs-metrics";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  buckets: AiObsTimeseriesBucket[];
  loading?: boolean;
}>();

const hasData = computed(() => props.buckets.length > 0);

const costOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "line" } },
  xAxis: { type: "time" },
  yAxis: { type: "value" },
  series: [
    {
      name: t("aiObsMetrics.charts.cost.series"),
      type: "line",
      smooth: true,
      showSymbol: false,
      areaStyle: { opacity: 0.18 },
      itemStyle: { color: SERIES_COLORS[2] },
      lineStyle: { color: SERIES_COLORS[2] },
      connectNulls: true,
      data: props.buckets.map((b) => [b.ts, Number(b.costUsd.toFixed(4))]),
    },
  ],
}));

const tokensOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
  xAxis: {
    type: "category",
    data: props.buckets.map((b) => new Date(b.ts).toISOString()),
  },
  yAxis: { type: "value" },
  series: [
    {
      name: t("aiObsMetrics.charts.tokens.prompt"),
      type: "bar",
      stack: "tokens",
      itemStyle: { color: SERIES_COLORS[0] },
      data: props.buckets.map((b) => b.promptTokens),
    },
    {
      name: t("aiObsMetrics.charts.tokens.completion"),
      type: "bar",
      stack: "tokens",
      itemStyle: { color: SERIES_COLORS[1] },
      data: props.buckets.map((b) => b.completionTokens),
    },
  ],
}));
</script>

<template>
  <TfoSectionCard :title="t('aiObsMetrics.sections.cost')" icon="carbon:currency-dollar">
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="LLM10022"
        signal="metrics"
        icon="currency-dollar"
        unit="USD"
        :title="t('aiObsMetrics.charts.cost.title')"
        :subtitle="t('aiObsMetrics.charts.cost.subtitle')"
        :description="t('aiObsMetrics.charts.cost.description')"
        :option="costOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="LLM10023"
        signal="metrics"
        icon="chart-histogram"
        unit="tokens"
        :title="t('aiObsMetrics.charts.tokens.title')"
        :subtitle="t('aiObsMetrics.charts.tokens.subtitle')"
        :description="t('aiObsMetrics.charts.tokens.description')"
        :option="tokensOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

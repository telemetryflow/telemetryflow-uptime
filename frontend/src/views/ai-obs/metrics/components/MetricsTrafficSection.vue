<script setup lang="ts">
/**
 * MetricsTrafficSection — Traces over time (LLM10020) + trace latency
 * percentiles (LLM10021). ONE TfoSectionCard, 2-column grid of TfoChartPanels.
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

const tracesOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "line" } },
  xAxis: { type: "time" },
  yAxis: { type: "value", minInterval: 1 },
  series: [
    {
      name: t("aiObsMetrics.charts.traces.series"),
      type: "line",
      smooth: true,
      showSymbol: false,
      areaStyle: { opacity: 0.15 },
      itemStyle: { color: SERIES_COLORS[0] },
      lineStyle: { color: SERIES_COLORS[0] },
      connectNulls: true,
      data: props.buckets.map((b) => [b.ts, b.traceCount]),
    },
  ],
}));

const latencyOption = computed<EChartsOption>(() => {
  const series: EChartsOption["series"] = (
    [
      ["p50", "latencyP50"],
      ["p90", "latencyP90"],
      ["p95", "latencyP95"],
      ["p99", "latencyP99"],
    ] as const
  ).map(([label, key], i) => ({
    name: t(`aiObsMetrics.charts.latency.${label}`),
    type: "line",
    smooth: true,
    showSymbol: false,
    connectNulls: true,
    itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
    lineStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
    data: props.buckets.map((b) => [b.ts, b[key]]),
  }));
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "line" } },
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series,
  };
});
</script>

<template>
  <TfoSectionCard :title="t('aiObsMetrics.sections.traffic')" icon="carbon:activity">
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="LLM10020"
        signal="traces"
        icon="chart-line"
        unit="count"
        :title="t('aiObsMetrics.charts.traces.title')"
        :subtitle="t('aiObsMetrics.charts.traces.subtitle')"
        :description="t('aiObsMetrics.charts.traces.description')"
        :option="tracesOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="LLM10021"
        signal="traces"
        icon="time"
        unit="ms"
        :title="t('aiObsMetrics.charts.latency.title')"
        :subtitle="t('aiObsMetrics.charts.latency.subtitle')"
        :description="t('aiObsMetrics.charts.latency.description')"
        :option="latencyOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

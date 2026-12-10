<script setup lang="ts">
/**
 * MetricsActivitySection — LLM vs Tool span counts (LLM10024) + LLM/Tool errors
 * over time (LLM10025). ONE TfoSectionCard, 2-column grid.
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

const spanOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "line" } },
  xAxis: { type: "time" },
  yAxis: { type: "value", minInterval: 1 },
  series: [
    {
      name: t("aiObsMetrics.charts.spanActivity.llm"),
      type: "line",
      smooth: true,
      showSymbol: false,
      connectNulls: true,
      itemStyle: { color: SERIES_COLORS[0] },
      lineStyle: { color: SERIES_COLORS[0] },
      data: props.buckets.map((b) => [b.ts, b.llmSpanCount]),
    },
    {
      name: t("aiObsMetrics.charts.spanActivity.tool"),
      type: "line",
      smooth: true,
      showSymbol: false,
      connectNulls: true,
      itemStyle: { color: SERIES_COLORS[3] },
      lineStyle: { color: SERIES_COLORS[3] },
      data: props.buckets.map((b) => [b.ts, b.toolSpanCount]),
    },
  ],
}));

const errorOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "line" } },
  xAxis: { type: "time" },
  yAxis: { type: "value", minInterval: 1 },
  series: [
    {
      name: t("aiObsMetrics.charts.errors.llm"),
      type: "line",
      smooth: true,
      showSymbol: false,
      connectNulls: true,
      itemStyle: { color: SERIES_COLORS[5] },
      lineStyle: { color: SERIES_COLORS[5] },
      data: props.buckets.map((b) => [b.ts, b.llmErrorCount]),
    },
    {
      name: t("aiObsMetrics.charts.errors.tool"),
      type: "line",
      smooth: true,
      showSymbol: false,
      connectNulls: true,
      itemStyle: { color: SERIES_COLORS[4] },
      lineStyle: { color: SERIES_COLORS[4] },
      data: props.buckets.map((b) => [b.ts, b.toolErrorCount]),
    },
  ],
}));
</script>

<template>
  <TfoSectionCard :title="t('aiObsMetrics.sections.activity')" icon="carbon:flow-modeler">
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="LLM10024"
        signal="traces"
        icon="flow-modeler"
        unit="count"
        :title="t('aiObsMetrics.charts.spanActivity.title')"
        :subtitle="t('aiObsMetrics.charts.spanActivity.subtitle')"
        :description="t('aiObsMetrics.charts.spanActivity.description')"
        :option="spanOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="LLM10025"
        signal="traces"
        icon="warning-alt"
        unit="count"
        :title="t('aiObsMetrics.charts.errors.title')"
        :subtitle="t('aiObsMetrics.charts.errors.subtitle')"
        :description="t('aiObsMetrics.charts.errors.description')"
        :option="errorOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

<script setup lang="ts">
/**
 * MetricsTokenDetailSection — prompt token details (LLM10026, stacked bar) +
 * completion token details (LLM10027, stacked bar). ONE TfoSectionCard.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { AiObsTokenDetails } from "@/api/ai-obs-metrics";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  tokenDetails: AiObsTokenDetails;
  loading?: boolean;
}>();

const hasData = computed(
  () => props.tokenDetails.prompt.total > 0 || props.tokenDetails.completion.total > 0,
);

// A single stacked bar (one category) makes the composition immediately legible.
const promptOption = computed<EChartsOption>(() => {
  const p = props.tokenDetails.prompt;
  const cat = [t("aiObsMetrics.charts.promptDetail.category")];
  const bar = (name: string, value: number, color: string) => ({
    name,
    type: "bar" as const,
    stack: "prompt",
    itemStyle: { color },
    data: [value],
  });
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: { type: "category", data: cat },
    yAxis: { type: "value" },
    series: [
      bar(t("aiObsMetrics.charts.promptDetail.uncached"), p.uncached, SERIES_COLORS[0]),
      bar(t("aiObsMetrics.charts.promptDetail.cached"), p.cached, SERIES_COLORS[2]),
      bar(t("aiObsMetrics.charts.promptDetail.audio"), p.audio, SERIES_COLORS[4]),
    ],
  };
});

const completionOption = computed<EChartsOption>(() => {
  const c = props.tokenDetails.completion;
  const cat = [t("aiObsMetrics.charts.completionDetail.category")];
  const bar = (name: string, value: number, color: string) => ({
    name,
    type: "bar" as const,
    stack: "completion",
    itemStyle: { color },
    data: [value],
  });
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: { type: "category", data: cat },
    yAxis: { type: "value" },
    series: [
      bar(t("aiObsMetrics.charts.completionDetail.text"), c.text, SERIES_COLORS[1]),
      bar(t("aiObsMetrics.charts.completionDetail.reasoning"), c.reasoning, SERIES_COLORS[3]),
      bar(t("aiObsMetrics.charts.completionDetail.audio"), c.audio, SERIES_COLORS[5]),
    ],
  };
});
</script>

<template>
  <TfoSectionCard :title="t('aiObsMetrics.sections.tokenDetail')" icon="carbon:string-text">
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="LLM10026"
        signal="metrics"
        icon="string-text"
        unit="tokens"
        :title="t('aiObsMetrics.charts.promptDetail.title')"
        :subtitle="t('aiObsMetrics.charts.promptDetail.subtitle')"
        :description="t('aiObsMetrics.charts.promptDetail.description')"
        :option="promptOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="LLM10027"
        signal="metrics"
        icon="string-text"
        unit="tokens"
        :title="t('aiObsMetrics.charts.completionDetail.title')"
        :subtitle="t('aiObsMetrics.charts.completionDetail.subtitle')"
        :description="t('aiObsMetrics.charts.completionDetail.description')"
        :option="completionOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

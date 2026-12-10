<script setup lang="ts">
/**
 * MetricsQualitySection — annotation & eval scores (LLM10028). Single full-width
 * TfoChartPanel inside ONE TfoSectionCard. Grouped bars by scope (span / trace /
 * session / eval), each category is an annotation/evaluator name.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { AiObsAnnotationScores, AnnotationScoreGroup } from "@/api/ai-obs-metrics";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  scores: AiObsAnnotationScores;
  loading?: boolean;
}>();

const hasData = computed(
  () =>
    props.scores.span.length > 0 ||
    props.scores.trace.length > 0 ||
    props.scores.session.length > 0 ||
    props.scores.evalScores.length > 0,
);

const option = computed<EChartsOption>(() => {
  const groups: Array<[string, AnnotationScoreGroup[]]> = [
    [t("aiObsMetrics.charts.annotations.span"), props.scores.span],
    [t("aiObsMetrics.charts.annotations.trace"), props.scores.trace],
    [t("aiObsMetrics.charts.annotations.session"), props.scores.session],
    [t("aiObsMetrics.charts.annotations.eval"), props.scores.evalScores],
  ];
  // Union of all annotation/evaluator names as the shared category axis.
  const names = Array.from(
    new Set(groups.flatMap(([, rows]) => rows.map((r) => r.name))),
  );
  const series: EChartsOption["series"] = groups.map(([scope, rows], i) => {
    const byName = new Map(rows.map((r) => [r.name, r.avgScore]));
    return {
      name: scope,
      type: "bar",
      itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
      data: names.map((n) => byName.get(n) ?? 0),
    };
  });
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: { type: "category", data: names },
    yAxis: { type: "value", max: 1, min: 0 },
    series,
  };
});
</script>

<template>
  <TfoSectionCard :title="t('aiObsMetrics.sections.quality')" icon="carbon:rule-test">
    <TfoChartPanel
      widget-id="LLM10028"
      signal="metrics"
      icon="rule-test"
      unit="score"
      :title="t('aiObsMetrics.charts.annotations.title')"
      :subtitle="t('aiObsMetrics.charts.annotations.subtitle')"
      :description="t('aiObsMetrics.charts.annotations.description')"
      :option="option"
      :loading="props.loading"
      show-query-bar
      :query-collapsed="true"
    />
  </TfoSectionCard>
</template>

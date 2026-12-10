<script setup lang="ts">
/**
 * FindingsChartSection — findings by severity (LLM10030) + findings by metric
 * (LLM10031). ONE TfoSectionCard, 2-column grid.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  severityBreakdown: { key: string; value: number }[];
  metricBreakdown: { key: string; value: number }[];
  loading?: boolean;
}>();

const hasData = computed(
  () =>
    props.severityBreakdown.some((s) => s.value > 0) ||
    props.metricBreakdown.some((m) => m.value > 0),
);

const severityColors: Record<string, string> = {
  critical: "#ef4444",
  warning: "#f59e0b",
  info: "#0ea5e9",
};

const severityOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
  xAxis: {
    type: "category",
    data: props.severityBreakdown.map((s) => t(`aiObsMonitors.severity.${s.key}`)),
  },
  yAxis: { type: "value", minInterval: 1 },
  series: [
    {
      name: t("aiObsMonitors.charts.bySeverity.series"),
      type: "bar",
      data: props.severityBreakdown.map((s) => ({
        value: s.value,
        itemStyle: { color: severityColors[s.key] ?? SERIES_COLORS[0] },
      })),
    },
  ],
}));

const metricOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "item" },
  series: [
    {
      name: t("aiObsMonitors.charts.byMetric.series"),
      type: "pie",
      radius: ["40%", "70%"],
      data: props.metricBreakdown.map((m, i) => ({
        name: t(`aiObsMonitors.metricType.${m.key}`),
        value: m.value,
        itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
      })),
    },
  ],
}));
</script>

<template>
  <TfoSectionCard :title="t('aiObsMonitors.sections.findings')" icon="carbon:chart-bar">
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="LLM10030"
        signal="metrics"
        icon="warning-hex"
        unit="count"
        :title="t('aiObsMonitors.charts.bySeverity.title')"
        :subtitle="t('aiObsMonitors.charts.bySeverity.subtitle')"
        :description="t('aiObsMonitors.charts.bySeverity.description')"
        :option="severityOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="LLM10031"
        signal="metrics"
        icon="chart-pie"
        unit="count"
        :title="t('aiObsMonitors.charts.byMetric.title')"
        :subtitle="t('aiObsMonitors.charts.byMetric.subtitle')"
        :description="t('aiObsMonitors.charts.byMetric.description')"
        :option="metricOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

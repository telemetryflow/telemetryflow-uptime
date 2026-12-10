<script setup lang="ts">
/**
 * AnomalyRulesChart — TFO BarChart overview of detection rules grouped by
 * detection method, split into Active (enabled) vs Inactive stacks. Default
 * display type is BAR (chart-type="bar"); TfoChart injects the standard
 * legend/slider/grid stack, so this option sets none of them.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoEmptyState } from "@/platform";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";
import type { DetectionRule, DetectionMethod } from "@/types/ai-intelligence";

const props = defineProps<{
  rules: DetectionRule[];
  loading?: boolean;
}>();

const { t } = useI18n();

const METHODS: DetectionMethod[] = [
  "z-score",
  "iqr",
  "isolation-forest",
  "lstm",
  "vae",
  "ensemble",
];

// Only methods that actually have rules, preserving the canonical order.
const methods = computed(() =>
  METHODS.filter((m) => props.rules.some((r) => r.detectionMethod === m)),
);

const activeCounts = computed(() =>
  methods.value.map(
    (m) => props.rules.filter((r) => r.detectionMethod === m && r.enabled).length,
  ),
);
const inactiveCounts = computed(() =>
  methods.value.map(
    (m) => props.rules.filter((r) => r.detectionMethod === m && !r.enabled).length,
  ),
);

const option = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
  xAxis: {
    type: "category",
    data: methods.value,
    axisLabel: { fontSize: 10 },
  },
  yAxis: { type: "value" },
  series: [
    {
      name: t("aiIntelligence.anomaly.rulesChart.active"),
      type: "bar",
      stack: "rules",
      data: activeCounts.value,
      itemStyle: { color: "#22c55e" },
    },
    {
      name: t("aiIntelligence.anomaly.rulesChart.inactive"),
      type: "bar",
      stack: "rules",
      data: inactiveCounts.value,
      itemStyle: { color: "#94a3b8" },
    },
  ],
}));

const queries = computed<QueryRow[]>(() => [
  {
    label: t("aiIntelligence.anomaly.rulesChart.active"),
    color: "#22c55e",
    query: "FETCH detection_rules AGGREGATE count BY detection_method WHERE enabled=true",
    enabled: true,
  },
  {
    label: t("aiIntelligence.anomaly.rulesChart.inactive"),
    color: "#94a3b8",
    query: "FETCH detection_rules AGGREGATE count BY detection_method WHERE enabled=false",
    enabled: true,
  },
]);
</script>

<template>
  <div class="anomaly-rules-chart">
    <TfoEmptyState
      v-if="!loading && rules.length === 0"
      icon="carbon:chart-bar"
      :title="t('aiIntelligence.anomaly.rulesChart.noData')"
    />
    <TfoChartPanel
      v-else
      :title="t('aiIntelligence.anomaly.rulesChart.title')"
      icon="carbon:chart-bar"
      :subtitle="t('aiIntelligence.anomaly.rulesChart.subtitle')"
      widget-id="AIN10002"
      signal="events"
      chart-type="bar"
      :description="t('aiIntelligence.anomaly.rulesChart.description')"
      :option="option"
      :loading="loading"
      :queries="queries"
      show-query-bar
      :query-collapsed="true"
    />
  </div>
</template>

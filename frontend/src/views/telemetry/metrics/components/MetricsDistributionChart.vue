<script setup lang="ts">
// MetricsDistributionChart — value distribution histogram of the queried metric
// (REAL data derived from the returned series values). Percentiles (avg/p50/p75/
// p90/p95/p99) render as standard Widget-Properties badges via `extra-badges`,
// so they appear consistently in BOTH the panel and the zoom popup.
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";

const { t } = useI18n();
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { EChartsOption } from "echarts";

// Default to a bar histogram; the tfo-ct-toggle lets users switch line/area/bar.
const distType = ref<ChartDisplayType>("bar");

interface Props {
  option: EChartsOption;
  hasData: boolean;
  p50: number;
  p75: number;
  p90: number;
  p95: number;
  p99: number;
  avg: number;
  fmt?: (n: number) => string;
}
const props = withDefaults(defineProps<Props>(), {
  fmt: (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-US"),
});

const extraBadges = computed(() => {
  if (!props.hasData) return [];
  const f = props.fmt;
  return [
    { label: "AVG", value: f(props.avg), variant: "avg" },
    { label: "P50", value: f(props.p50), variant: "p50" },
    { label: "P75", value: f(props.p75), variant: "p75" },
    { label: "P90", value: f(props.p90), variant: "p90" },
    { label: "P95", value: f(props.p95), variant: "p95" },
    { label: "P99", value: f(props.p99), variant: "p99" },
  ];
});
</script>

<template>
  <TfoChartPanel
    v-model:chart-type="distType"
    :title="t('telemetry.metrics.valueDistribution')"
    icon="chart-histogram"
    :option="option"
    unit="count"
    widget-id="MET10008"
    signal="metrics"
    :description="t('telemetry.metrics.valueDistributionDesc')"
    :extra-badges="extraBadges"
    :subtitle="t('telemetry.metrics.valueDistributionSubtitle')"
    show-query-bar
    :query-collapsed="true"
  />
</template>

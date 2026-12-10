<script setup lang="ts">
/**
 * RumPerfVitalsSection — interaction/paint responsiveness deep-dive. ONE
 * TfoSectionCard, 2-column grid: LCP p50/p75/p95 (RUM10006) and INP p50/p75/p95
 * (RUM10007). Series are driven from the real /timeseries percentile buckets.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { RumTimeseriesBucket } from "@/api/rum";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  buckets: RumTimeseriesBucket[];
  loading?: boolean;
}>();

const hasData = computed(() => props.buckets.length > 0);

function percentileOption(
  keys: [keyof RumTimeseriesBucket, keyof RumTimeseriesBucket, keyof RumTimeseriesBucket],
): EChartsOption {
  const labels = [t("rum.perf.p50"), t("rum.perf.p75"), t("rum.perf.p95")];
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "line" } },
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series: keys.map((key, i) => ({
      name: labels[i],
      type: "line",
      smooth: true,
      showSymbol: false,
      connectNulls: true,
      itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
      lineStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
      data: props.buckets.map((b) => [b.ts, b[key] as number]),
    })),
  };
}

const lcpOption = computed<EChartsOption>(() =>
  percentileOption(["p50LcpMs", "p75LcpMs", "p95LcpMs"]),
);
const inpOption = computed<EChartsOption>(() =>
  percentileOption(["p50InpMs", "p75InpMs", "p95InpMs"]),
);
</script>

<template>
  <TfoSectionCard :title="t('rum.perf.sections.responsiveness')" icon="carbon:meter">
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="RUM10006"
        signal="rum"
        icon="hourglass"
        unit="ms"
        :title="t('rum.perf.charts.lcp.title')"
        :subtitle="t('rum.perf.charts.lcp.subtitle')"
        :description="t('rum.perf.charts.lcp.description')"
        :option="lcpOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="RUM10007"
        signal="rum"
        icon="touch-1"
        unit="ms"
        :title="t('rum.perf.charts.inp.title')"
        :subtitle="t('rum.perf.charts.inp.subtitle')"
        :description="t('rum.perf.charts.inp.description')"
        :option="inpOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

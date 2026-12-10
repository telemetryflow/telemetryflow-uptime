<script setup lang="ts">
/**
 * RumPerfLoadingSection — loading & visual-stability deep-dive. ONE
 * TfoSectionCard, 2-column grid: FCP/TTFB p75 (RUM10008) and CLS p50/p75/p95
 * (RUM10009). Series come from the real /timeseries percentile buckets.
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

const loadOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "line" } },
  xAxis: { type: "time" },
  yAxis: { type: "value" },
  series: (
    [
      ["fcp", "p75FcpMs"],
      ["ttfb", "p75TtfbMs"],
    ] as const
  ).map(([label, key], i) => ({
    name: t(`rum.perf.charts.load.${label}`),
    type: "line",
    smooth: true,
    showSymbol: false,
    connectNulls: true,
    itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
    lineStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
    data: props.buckets.map((b) => [b.ts, b[key]]),
  })),
}));

const clsOption = computed<EChartsOption>(() => {
  const labels = [t("rum.perf.p50"), t("rum.perf.p75"), t("rum.perf.p95")];
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "line" } },
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series: (["p50Cls", "p75Cls", "p95Cls"] as const).map((key, i) => ({
      name: labels[i],
      type: "line",
      smooth: true,
      showSymbol: false,
      connectNulls: true,
      itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
      lineStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
      data: props.buckets.map((b) => [b.ts, b[key]]),
    })),
  };
});
</script>

<template>
  <TfoSectionCard :title="t('rum.perf.sections.loading')" icon="carbon:flash">
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="RUM10008"
        signal="rum"
        icon="flash"
        unit="ms"
        :title="t('rum.perf.charts.load.title')"
        :subtitle="t('rum.perf.charts.load.subtitle')"
        :description="t('rum.perf.charts.load.description')"
        :option="loadOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="RUM10009"
        signal="rum"
        icon="move"
        unit="count"
        :title="t('rum.perf.charts.cls.title')"
        :subtitle="t('rum.perf.charts.cls.subtitle')"
        :description="t('rum.perf.charts.cls.description')"
        :option="clsOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

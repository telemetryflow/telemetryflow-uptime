<script setup lang="ts">
/**
 * RumVitalsSection — Core Web Vitals trends. ONE TfoSectionCard, 2-column grid:
 * p75 LCP + INP latency (RUM10003) and p75 CLS layout-shift (RUM10004).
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

const latencyOption = computed<EChartsOption>(() => {
  const series: EChartsOption["series"] = (
    [
      ["lcp", "p75LcpMs"],
      ["inp", "p75InpMs"],
    ] as const
  ).map(([label, key], i) => ({
    name: t(`rum.charts.vitalsLatency.${label}`),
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

const clsOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "line" } },
  xAxis: { type: "time" },
  yAxis: { type: "value" },
  series: [
    {
      name: t("rum.charts.vitalsCls.series"),
      type: "line",
      smooth: true,
      showSymbol: false,
      areaStyle: { opacity: 0.15 },
      itemStyle: { color: SERIES_COLORS[2] },
      lineStyle: { color: SERIES_COLORS[2] },
      connectNulls: true,
      data: props.buckets.map((b) => [b.ts, b.p75Cls]),
    },
  ],
}));
</script>

<template>
  <TfoSectionCard :title="t('rum.sections.vitals')" icon="carbon:meter">
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="RUM10003"
        signal="rum"
        icon="hourglass"
        unit="ms"
        :title="t('rum.charts.vitalsLatency.title')"
        :subtitle="t('rum.charts.vitalsLatency.subtitle')"
        :description="t('rum.charts.vitalsLatency.description')"
        :option="latencyOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="RUM10004"
        signal="rum"
        icon="move"
        unit="count"
        :title="t('rum.charts.vitalsCls.title')"
        :subtitle="t('rum.charts.vitalsCls.subtitle')"
        :description="t('rum.charts.vitalsCls.description')"
        :option="clsOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

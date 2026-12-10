<script setup lang="ts">
/**
 * RumSessionsEngagementSection — session engagement/quality. ONE TfoSectionCard,
 * 2-column grid: Views per session over time (RUM10016, derived views/sessions)
 * and Error rate over time (RUM10017). Series are driven from the real
 * /timeseries buckets, mirroring the RUM Performance section design.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { RumTimeseriesBucket } from "@/api/rum";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  buckets: RumTimeseriesBucket[];
  loading?: boolean;
}>();

function seriesLine(
  seriesName: string,
  colorIdx: number,
  data: [number, number][],
): EChartsOption {
  const color = SERIES_COLORS[colorIdx % SERIES_COLORS.length];
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "line" } },
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series: [
      {
        name: seriesName,
        type: "line",
        smooth: true,
        showSymbol: false,
        connectNulls: true,
        areaStyle: { opacity: 0.08 },
        itemStyle: { color },
        lineStyle: { color },
        data,
      },
    ],
  };
}

const viewsPerSessionOption = computed<EChartsOption>(() =>
  seriesLine(
    t("rum.sessions.charts.viewsPerSession.title"),
    2,
    props.buckets.map((b) => [
      b.ts,
      b.sessions > 0 ? Number((b.views / b.sessions).toFixed(2)) : 0,
    ]),
  ),
);
const errorRateOption = computed<EChartsOption>(() =>
  seriesLine(
    t("rum.sessions.charts.errorRate.title"),
    3,
    props.buckets.map((b) => [b.ts, b.errorRate]),
  ),
);
</script>

<template>
  <TfoSectionCard :title="t('rum.sessions.sections.engagement')" icon="carbon:chart-line-smooth">
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="RUM10016"
        signal="rum"
        icon="chart-line-smooth"
        :title="t('rum.sessions.charts.viewsPerSession.title')"
        :subtitle="t('rum.sessions.charts.viewsPerSession.subtitle')"
        :description="t('rum.sessions.charts.viewsPerSession.description')"
        :option="viewsPerSessionOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="RUM10017"
        signal="rum"
        icon="warning-alt"
        unit="%"
        :title="t('rum.sessions.charts.errorRate.title')"
        :subtitle="t('rum.sessions.charts.errorRate.subtitle')"
        :description="t('rum.sessions.charts.errorRate.description')"
        :option="errorRateOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

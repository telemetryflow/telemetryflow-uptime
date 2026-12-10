<script setup lang="ts">
/**
 * RumTrafficSection — Sessions over time (RUM10001) + Page views over time
 * (RUM10002). ONE TfoSectionCard, 2-column grid of TfoChartPanels.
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

const sessionsOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "line" } },
  xAxis: { type: "time" },
  yAxis: { type: "value", minInterval: 1 },
  series: [
    {
      name: t("rum.charts.sessions.series"),
      type: "line",
      smooth: true,
      showSymbol: false,
      areaStyle: { opacity: 0.15 },
      itemStyle: { color: SERIES_COLORS[0] },
      lineStyle: { color: SERIES_COLORS[0] },
      connectNulls: true,
      data: props.buckets.map((b) => [b.ts, b.sessions]),
    },
  ],
}));

const viewsOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "line" } },
  xAxis: { type: "time" },
  yAxis: { type: "value", minInterval: 1 },
  series: [
    {
      name: t("rum.charts.views.series"),
      type: "line",
      smooth: true,
      showSymbol: false,
      areaStyle: { opacity: 0.15 },
      itemStyle: { color: SERIES_COLORS[1] },
      lineStyle: { color: SERIES_COLORS[1] },
      connectNulls: true,
      data: props.buckets.map((b) => [b.ts, b.views]),
    },
  ],
}));
</script>

<template>
  <TfoSectionCard :title="t('rum.sections.traffic')" icon="carbon:activity">
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="RUM10001"
        signal="rum"
        icon="chart-bar"
        unit="count"
        chart-type="bar"
        :title="t('rum.charts.sessions.title')"
        :subtitle="t('rum.charts.sessions.subtitle')"
        :description="t('rum.charts.sessions.description')"
        :option="sessionsOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="RUM10002"
        signal="rum"
        icon="chart-bar"
        unit="count"
        chart-type="bar"
        :title="t('rum.charts.views.title')"
        :subtitle="t('rum.charts.views.subtitle')"
        :description="t('rum.charts.views.description')"
        :option="viewsOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

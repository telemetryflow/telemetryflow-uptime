<script setup lang="ts">
/**
 * RumSessionsVolumeSection — session traffic volume. ONE TfoSectionCard,
 * 2-column grid: Sessions over time (RUM10014) and Page views over time
 * (RUM10015). Series are driven from the real /timeseries buckets (full
 * window), mirroring the RUM Performance section design.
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

function lineOption(
  key: keyof RumTimeseriesBucket,
  seriesName: string,
  colorIdx: number,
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
        data: props.buckets.map((b) => [b.ts, b[key] as number]),
      },
    ],
  };
}

const sessionsOption = computed<EChartsOption>(() =>
  lineOption("sessions", t("rum.sessions.charts.sessionsOverTime.title"), 0),
);
const viewsOption = computed<EChartsOption>(() =>
  lineOption("views", t("rum.sessions.charts.viewsOverTime.title"), 1),
);
</script>

<template>
  <TfoSectionCard :title="t('rum.sessions.sections.volume')" icon="carbon:user-multiple">
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="RUM10014"
        signal="rum"
        icon="user-multiple"
        unit="count"
        :title="t('rum.sessions.charts.sessionsOverTime.title')"
        :subtitle="t('rum.sessions.charts.sessionsOverTime.subtitle')"
        :description="t('rum.sessions.charts.sessionsOverTime.description')"
        :option="sessionsOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="RUM10015"
        signal="rum"
        icon="document-multiple"
        unit="count"
        :title="t('rum.sessions.charts.viewsOverTime.title')"
        :subtitle="t('rum.sessions.charts.viewsOverTime.subtitle')"
        :description="t('rum.sessions.charts.viewsOverTime.description')"
        :option="viewsOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

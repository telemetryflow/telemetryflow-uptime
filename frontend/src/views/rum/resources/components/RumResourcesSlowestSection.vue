<script setup lang="ts">
/**
 * RumResourcesSlowestSection — slowest resources (RUM10012). ONE TfoSectionCard
 * with a single full-width horizontal bar TfoChartPanel, ranked from the real
 * resource-timing rows (/resources).
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { RumResourceSlice } from "../useRumResourcesData";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  slowest: RumResourceSlice[];
  loading?: boolean;
}>();

const hasData = computed(() => props.slowest.length > 0);

const slowestOption = computed<EChartsOption>(() => {
  const ordered = [...props.slowest].sort((a, b) => a.durationMs - b.durationMs);
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: { type: "value" },
    yAxis: { type: "category", data: ordered.map((s) => s.label) },
    series: [
      {
        name: t("rum.resources.charts.slowest.series"),
        type: "bar",
        itemStyle: { color: SERIES_COLORS[3 % SERIES_COLORS.length] },
        data: ordered.map((s) => s.durationMs),
      },
    ],
  };
});
</script>

<template>
  <TfoSectionCard :title="t('rum.resources.sections.slowest')" icon="carbon:meter-alt">
    <TfoChartPanel
      widget-id="RUM10012"
      signal="rum"
      icon="meter-alt"
      unit="ms"
      :title="t('rum.resources.charts.slowest.title')"
      :subtitle="t('rum.resources.charts.slowest.subtitle')"
      :description="t('rum.resources.charts.slowest.description')"
      :option="slowestOption"
      :loading="props.loading"
      show-query-bar
      :query-collapsed="true"
    />
  </TfoSectionCard>
</template>

<script setup lang="ts">
/**
 * RumErrorTypesSection — top JS error types (RUM10011). ONE TfoSectionCard with a
 * single full-width horizontal bar TfoChartPanel, aggregated from the real error
 * groups (/errors) by error type.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { RumErrorTypeSlice } from "../useRumErrorsData";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  types: RumErrorTypeSlice[];
  loading?: boolean;
}>();

const hasData = computed(() => props.types.length > 0);

const typesOption = computed<EChartsOption>(() => {
  const ordered = [...props.types].sort((a, b) => a.count - b.count);
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: { type: "value", minInterval: 1 },
    yAxis: { type: "category", data: ordered.map((s) => s.type) },
    series: [
      {
        name: t("rum.errors.charts.types.series"),
        type: "bar",
        itemStyle: { color: SERIES_COLORS[0] },
        data: ordered.map((s) => s.count),
      },
    ],
  };
});
</script>

<template>
  <TfoSectionCard :title="t('rum.errors.sections.types')" icon="carbon:categories">
    <TfoChartPanel
      widget-id="RUM10011"
      signal="rum"
      icon="categories"
      unit="count"
      :title="t('rum.errors.charts.types.title')"
      :subtitle="t('rum.errors.charts.types.subtitle')"
      :description="t('rum.errors.charts.types.description')"
      :option="typesOption"
      :loading="props.loading"
      show-query-bar
      :query-collapsed="true"
    />
  </TfoSectionCard>
</template>

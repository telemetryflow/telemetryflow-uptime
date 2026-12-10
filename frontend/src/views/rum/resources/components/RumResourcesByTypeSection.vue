<script setup lang="ts">
/**
 * RumResourcesByTypeSection — resource requests by host (RUM10013). ONE
 * TfoSectionCard with a single full-width bar TfoChartPanel, aggregated from the
 * real resource-timing rows (/resources) by URL host.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { RumHostSlice } from "../useRumResourcesData";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  byHost: RumHostSlice[];
  loading?: boolean;
}>();

const hasData = computed(() => props.byHost.length > 0);

const byHostOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
  xAxis: { type: "category", data: props.byHost.map((s) => s.host), axisLabel: { interval: 0, rotate: 20 } },
  yAxis: { type: "value", minInterval: 1 },
  series: [
    {
      name: t("rum.resources.charts.byHost.series"),
      type: "bar",
      itemStyle: { color: SERIES_COLORS[1 % SERIES_COLORS.length] },
      data: props.byHost.map((s) => s.count),
    },
  ],
}));
</script>

<template>
  <TfoSectionCard :title="t('rum.resources.sections.byHost')" icon="carbon:network-3">
    <TfoChartPanel
      widget-id="RUM10013"
      signal="rum"
      icon="network-3"
      unit="count"
      :title="t('rum.resources.charts.byHost.title')"
      :subtitle="t('rum.resources.charts.byHost.subtitle')"
      :description="t('rum.resources.charts.byHost.description')"
      :option="byHostOption"
      :loading="props.loading"
      show-query-bar
      :query-collapsed="true"
    />
  </TfoSectionCard>
</template>

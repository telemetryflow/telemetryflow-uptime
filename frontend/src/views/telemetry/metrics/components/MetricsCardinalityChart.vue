<script setup lang="ts">
// MetricsCardinalityChart — cardinality by tag (REAL: distinct label values per
// tag key from /metrics/labels) as a vertical bar chart, with the tfo-ct-toolbar
// chart-type toggle.
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";

const { t } = useI18n();
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { EChartsOption } from "echarts";

defineProps<{
  option: EChartsOption;
  hasData: boolean;
}>();

// Default to bar; the tfo-ct-toolbar lets users switch line/area/bar.
const cardType = ref<ChartDisplayType>("bar");
</script>

<template>
  <TfoChartPanel
    v-model:chart-type="cardType"
    :title="t('telemetry.metrics.cardinalityByTag')"
    icon="chart-bar"
    :option="option"
    unit="count"
    widget-id="MET10009"
    signal="metrics"
    :description="hasData ? t('telemetry.metrics.cardinalityByTagDesc') : t('telemetry.metrics.cardinalityByTagHint')"
    :subtitle="t('telemetry.metrics.cardinalityByTagSubtitle')"
    show-query-bar
    :query-collapsed="true"
  />
</template>

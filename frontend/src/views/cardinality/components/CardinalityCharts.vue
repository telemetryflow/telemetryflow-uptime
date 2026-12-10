<script setup lang="ts">
/**
 * CardinalityCharts — overview chart group (CRD10001 + CRD10002) inside ONE
 * TfoSectionCard, laid out as a 2-column grid. Each chart is a TfoChartPanel.
 */
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoChartPanel } from "@/platform";

const { t } = useI18n();

defineProps<{
  tierOption: EChartsOption;
  capabilityOption: EChartsOption;
  loading?: boolean;
}>();
</script>

<template>
  <TfoSectionCard
    :title="t('cardinality.charts.groupTitle')"
    icon="carbon:chart-histogram"
  >
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="CRD10001"
        signal="metrics"
        icon="chart-bar"
        unit="count"
        chart-type="bar"
        :title="t('cardinality.charts.tierTitle')"
        :subtitle="t('cardinality.charts.tierSubtitle')"
        :description="t('cardinality.charts.tierDescription')"
        :option="tierOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="CRD10002"
        signal="metrics"
        icon="categories"
        unit="count"
        chart-type="bar"
        :title="t('cardinality.charts.capabilityTitle')"
        :subtitle="t('cardinality.charts.capabilitySubtitle')"
        :description="t('cardinality.charts.capabilityDescription')"
        :option="capabilityOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";
import type { EChartsOption } from "echarts";

const { t } = useI18n();

interface Props {
  option: EChartsOption;
  loading?: boolean;
}

withDefaults(defineProps<Props>(), {
  loading: false,
});
</script>

<template>
  <TfoChartPanel
    :title="t('telemetry.exemplars.chartTitle')"
    icon="chart-scatter"
    :option="option"
    :loading="loading"
    :show-type-toggle="false"
    widget-id="EXP10005"
    signal="exemplars"
    :description="t('telemetry.exemplars.chartDescription')"
    :subtitle="t('telemetry.exemplars.chartTitleSubtitle')"
    show-query-bar
    :query-collapsed="true"
  />
</template>

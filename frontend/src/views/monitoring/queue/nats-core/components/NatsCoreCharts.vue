<script setup lang="ts">
import { ref } from "vue";
import type { EChartsOption } from "echarts";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";

interface Props {
  option: EChartsOption;
  barOption: EChartsOption;
  loading?: boolean;
}
withDefaults(defineProps<Props>(), { loading: false });
const { t } = useI18n();
const chartType = ref<ChartDisplayType>("line");
</script>

<template>
  <div class="grid grid--2">
    <TfoChartPanel
      v-model:chart-type="chartType"
      :title="t('monitoring.queue.natsCore.messageThroughput')"
      icon="carbon:flash"
      :subtitle="t('monitoring.queue.natsCore.messageThroughputSub')"
      unit="msg/s"
      widget-id="NTC10001"
      signal="metrics"
      :description="t('monitoring.queue.natsCore.messageThroughputDesc')"
      show-query-bar :query-collapsed="true"
      :option="option"
      :loading="loading"
    />
    <TfoChartPanel
      :title="t('monitoring.queue.shared.topChartTitle')"
      icon="carbon:chart-bar"
      :subtitle="t('monitoring.queue.shared.topChartSubtitle')"
      unit="msg/s"
      widget-id="NTC10020"
      signal="metrics"
      :description="t('monitoring.queue.shared.topChartDesc')"
      show-query-bar :query-collapsed="true"
      :option="barOption"
      :loading="loading"
    />
  </div>
</template>

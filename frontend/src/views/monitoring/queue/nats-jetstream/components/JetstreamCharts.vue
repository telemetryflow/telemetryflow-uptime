<script setup lang="ts">
import { ref } from "vue";
import type { EChartsOption } from "echarts";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";

defineProps<{
  throughputOption: EChartsOption;
  barOption: EChartsOption;
  loading?: boolean;
}>();

const { t } = useI18n();
const chartType = ref<"line" | "area" | "bar" | "stacked-bar">("area");
</script>

<template>
  <div class="grid grid--2">
    <TfoChartPanel
      v-model:chart-type="chartType"
      :title="t('monitoring.queue.jetstream.throughputTitle')"
      icon="carbon:chart-line-smooth"
      :subtitle="t('monitoring.queue.jetstream.throughputSub')"
      widget-id="NTJ10010"
      signal="metrics"
      unit="msg/s"
      :description="t('monitoring.queue.jetstream.throughputDesc')"
      show-query-bar :query-collapsed="true"
      :option="throughputOption"
      :loading="loading"
    />
    <TfoChartPanel
      :title="t('monitoring.queue.shared.topChartTitle')"
      icon="carbon:chart-bar"
      :subtitle="t('monitoring.queue.shared.topChartSubtitle')"
      widget-id="NTJ10011"
      signal="metrics"
      unit="msg"
      :description="t('monitoring.queue.shared.topChartDesc')"
      show-query-bar :query-collapsed="true"
      :option="barOption"
      :loading="loading"
    />
  </div>
</template>

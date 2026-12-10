<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { EChartsOption } from "echarts";

defineProps<{ throughputOption: EChartsOption; barOption: EChartsOption; loading?: boolean }>();
const { t } = useI18n();
</script>

<template>
  <div class="grid grid--2">
    <TfoChartPanel
      widget-id="MQT10001"
      signal="metrics"
      :title="t('monitoring.queue.mqtt.messageThroughput')"
      icon="carbon:flash"
      :subtitle="t('monitoring.queue.mqtt.messageThroughputSub')"
      :description="t('monitoring.queue.mqtt.messageThroughputDesc')"
      unit="msg/s"
      :option="throughputOption"
      show-query-bar
      :query-collapsed="true"
      :loading="loading"
    />
    <TfoChartPanel
      widget-id="MQT10002"
      signal="metrics"
      :title="t('monitoring.queue.shared.topChartTitle')"
      icon="carbon:chart-bar"
      :subtitle="t('monitoring.queue.shared.topChartSubtitle')"
      :description="t('monitoring.queue.shared.topChartDesc')"
      unit="msg/s"
      :option="barOption"
      show-query-bar
      :query-collapsed="true"
      :loading="loading"
    />
  </div>
</template>

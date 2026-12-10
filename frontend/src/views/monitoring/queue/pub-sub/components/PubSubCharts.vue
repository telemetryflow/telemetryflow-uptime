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
      widget-id="PBS10001"
      signal="metrics"
      :title="t('monitoring.queue.pubsub.throughputTitle')"
      icon="carbon:flash"
      :subtitle="t('monitoring.queue.pubsub.throughputSub')"
      :description="t('monitoring.queue.pubsub.throughputDesc')"
      unit="msg/s"
      :option="throughputOption"
      show-query-bar
      :query-collapsed="true"
      :loading="loading"
    />
    <TfoChartPanel
      widget-id="PBS10002"
      signal="metrics"
      :title="t('monitoring.queue.shared.topChartTitle')"
      icon="carbon:chart-bar"
      :subtitle="t('monitoring.queue.shared.topChartSubtitle')"
      :description="t('monitoring.queue.shared.topChartDesc')"
      unit="msg"
      :option="barOption"
      show-query-bar
      :query-collapsed="true"
      :loading="loading"
    />
  </div>
</template>

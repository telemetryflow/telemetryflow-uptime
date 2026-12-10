<script setup lang="ts">
import type { EChartsOption } from "echarts";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";

defineProps<{ throughputOption: EChartsOption; barOption: EChartsOption; loading?: boolean }>();
const { t } = useI18n();
</script>

<template>
  <div class="grid grid--2">
    <TfoChartPanel
      :title="t('monitoring.queue.rabbitmq.messageThroughput')"
      :subtitle="t('monitoring.queue.rabbitmq.throughputSub')"
      icon="carbon:data-transfer"
      unit="msg/s"
      widget-id="RBT10001"
      signal="metrics"
      :description="t('monitoring.queue.rabbitmq.messageThroughputDesc')"
      show-query-bar
      :query-collapsed="true"
      :option="throughputOption"
      :loading="loading"
    />
    <TfoChartPanel
      :title="t('monitoring.queue.shared.topChartTitle')"
      :subtitle="t('monitoring.queue.shared.topChartSubtitle')"
      icon="carbon:chart-bar"
      unit="msg"
      widget-id="RBT10002"
      signal="metrics"
      :description="t('monitoring.queue.shared.topChartDesc')"
      show-query-bar
      :query-collapsed="true"
      :option="barOption"
      :loading="loading"
    />
  </div>
</template>

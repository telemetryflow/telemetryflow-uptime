<script setup lang="ts">
import type { EChartsOption } from "echarts";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";

interface Props {
  throughputOption: EChartsOption;
  barOption: EChartsOption;
  loading?: boolean;
}
defineProps<Props>();
const { t } = useI18n();
</script>

<template>
  <div class="grid grid--2">
    <TfoChartPanel
      :title="t('monitoring.queue.kafka.clusterThroughput')"
      icon="carbon:flash"
      :subtitle="t('monitoring.queue.kafka.clusterThroughputSub')"
      unit="msg/s"
      widget-id="CFQ10001"
      signal="metrics"
      :description="t('monitoring.queue.confluent.throughputDesc')"
      show-query-bar
      :query-collapsed="true"
      :option="throughputOption"
      :loading="loading"
    />
    <TfoChartPanel
      :title="t('monitoring.queue.shared.topChartTitle')"
      icon="carbon:chart-bar"
      :subtitle="t('monitoring.queue.shared.topChartSubtitle')"
      unit="msg/s"
      widget-id="CFQ10002"
      signal="metrics"
      :description="t('monitoring.queue.shared.topChartDesc')"
      show-query-bar
      :query-collapsed="true"
      :option="barOption"
      :loading="loading"
    />
  </div>
</template>

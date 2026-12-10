<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
import type { EChartsOption } from "echarts";
import { useI18n } from "vue-i18n";
import { ref } from "vue";
import { TfoChartPanel, TfoSectionCard } from "@/platform";

defineProps<{
  depthOption: EChartsOption;
  rateOption: EChartsOption;
  memoryOption: EChartsOption;
  loading?: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="collapsed"
    :title="t('monitoring.queue.shared.performanceMetrics')"
    icon="carbon:chart-line"
  >
    <div class="grid grid--2">
      <TfoChartPanel
        :title="t('monitoring.queue.rabbitmq.messageDepth')"
        :subtitle="t('monitoring.queue.rabbitmq.messageDepthSub')"
        icon="carbon:inbox"
        unit="msg"
        widget-id="RBT10010"
        signal="metrics"
        :description="t('monitoring.queue.rabbitmq.messageDepthDesc')"
        :height="CHART_HEIGHT_MINI"
        :option="depthOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('monitoring.queue.shared.throughput')"
        :subtitle="t('monitoring.queue.rabbitmq.rateSub')"
        icon="carbon:data-transfer"
        unit="msg/s"
        widget-id="RBT10011"
        signal="metrics"
        :description="t('monitoring.queue.rabbitmq.rateDesc')"
        :height="CHART_HEIGHT_MINI"
        :option="rateOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('monitoring.queue.shared.memoryUsed')"
        :subtitle="t('monitoring.queue.rabbitmq.memorySub')"
        icon="carbon:chip"
        unit="bytes"
        widget-id="RBT10012"
        signal="metrics"
        :description="t('monitoring.queue.rabbitmq.memoryDesc')"
        :height="CHART_HEIGHT_MINI"
        :option="memoryOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
import { ref } from "vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { EChartsOption } from "echarts";
import { useI18n } from "vue-i18n";

defineProps<{
  throughputOption: EChartsOption;
  lagOption: EChartsOption;
  latencyOption: EChartsOption;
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
        widget-id="KFQ10010"
        signal="metrics"
        :title="t('monitoring.queue.shared.throughput')"
        :subtitle="t('monitoring.queue.kafka.detail.throughputSubtitle')"
        icon="carbon:flash"
        :description="t('monitoring.queue.kafka.throughputDesc')"
        unit="msg/s"
        :option="throughputOption"
        :height="CHART_HEIGHT_MINI"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="KFQ10011"
        signal="metrics"
        :title="t('monitoring.queue.shared.consumerLag')"
        :subtitle="t('monitoring.queue.kafka.detail.lagSubtitle')"
        icon="carbon:timer"
        :description="t('monitoring.queue.kafka.consumerLagDesc')"
        unit="msg"
        :option="lagOption"
        :height="CHART_HEIGHT_MINI"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="KFQ10012"
        signal="metrics"
        :title="t('monitoring.queue.shared.requestLatency')"
        :subtitle="t('monitoring.queue.kafka.detail.latencySubtitle')"
        icon="carbon:time"
        :description="t('monitoring.queue.kafka.requestLatencyDesc')"
        unit="ms"
        :option="latencyOption"
        :height="CHART_HEIGHT_MINI"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

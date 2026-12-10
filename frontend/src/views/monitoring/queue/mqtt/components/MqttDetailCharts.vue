<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
import { ref } from "vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { EChartsOption } from "echarts";
import { useI18n } from "vue-i18n";

defineProps<{
  throughputOption: EChartsOption;
  connectionsOption: EChartsOption;
  bytesOption: EChartsOption;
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
        widget-id="MQT10010"
        signal="metrics"
        :title="t('monitoring.queue.shared.throughput')"
        :subtitle="t('monitoring.queue.mqtt.detail.throughputSubtitle')"
        icon="carbon:flash"
        :description="t('monitoring.queue.mqtt.throughputDesc')"
        unit="msg/s"
        :option="throughputOption"
        :height="CHART_HEIGHT_MINI"
        show-query-bar
        :query-collapsed="true"
        :loading="loading"
      />
      <TfoChartPanel
        widget-id="MQT10011"
        signal="metrics"
        :title="t('monitoring.queue.shared.connections')"
        :subtitle="t('monitoring.queue.mqtt.detail.connectionsSubtitle')"
        icon="carbon:connect"
        :description="t('monitoring.queue.mqtt.connectionsDesc')"
        unit="conn"
        :option="connectionsOption"
        :height="CHART_HEIGHT_MINI"
        show-query-bar
        :query-collapsed="true"
        :loading="loading"
      />
      <TfoChartPanel
        widget-id="MQT10012"
        signal="metrics"
        :title="t('monitoring.queue.mqtt.bytesRate')"
        :subtitle="t('monitoring.queue.mqtt.detail.bytesSubtitle')"
        icon="carbon:arrow-down"
        :description="t('monitoring.queue.mqtt.bytesDesc')"
        unit="B/s"
        :option="bytesOption"
        :height="CHART_HEIGHT_MINI"
        show-query-bar
        :query-collapsed="true"
        :loading="loading"
      />
    </div>
  </TfoSectionCard>
</template>

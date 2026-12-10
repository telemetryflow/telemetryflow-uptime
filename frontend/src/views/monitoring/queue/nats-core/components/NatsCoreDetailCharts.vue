<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
import { ref } from "vue";
import type { EChartsOption } from "echarts";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";

interface Props {
  connectionsOption: EChartsOption;
  messagesOption: EChartsOption;
  subscriptionsOption: EChartsOption;
  bytesOption?: EChartsOption;
  slowConsumersOption?: EChartsOption;
  loading?: boolean;
}
withDefaults(defineProps<Props>(), { bytesOption: undefined, slowConsumersOption: undefined, loading: false });

const { t } = useI18n();
const connType = ref<ChartDisplayType>("line");
const msgType = ref<ChartDisplayType>("line");
const subsType = ref<ChartDisplayType>("line");
const bytesType = ref<ChartDisplayType>("line");
const slowType = ref<ChartDisplayType>("line");
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.queue.shared.performanceMetrics')"
    icon="carbon:chart-line"
    v-model:collapsed="collapsed"
  >
    <div class="grid grid--2">
    <TfoChartPanel
      v-model:chart-type="connType"
      :title="t('monitoring.queue.shared.connections')"
      icon="carbon:connection-two-way"
      :subtitle="t('monitoring.queue.natsCore.connectionsSub')"
      widget-id="NTC10010"
      signal="metrics"
      :description="t('monitoring.queue.natsCore.connectionsDesc')"
      :height="CHART_HEIGHT_MINI"
      :option="connectionsOption"
      :loading="loading"
      show-query-bar
      :query-collapsed="true"
    />
    <TfoChartPanel
      v-model:chart-type="msgType"
      :title="t('monitoring.queue.natsCore.messagesInOut')"
      icon="carbon:flash"
      :subtitle="t('monitoring.queue.natsCore.messagesInOutSub')"
      unit="msg/s"
      widget-id="NTC10011"
      signal="metrics"
      :description="t('monitoring.queue.natsCore.messagesInOutDesc')"
      :height="CHART_HEIGHT_MINI"
      :option="messagesOption"
      :loading="loading"
      show-query-bar
      :query-collapsed="true"
    />
    <TfoChartPanel
      v-if="bytesOption"
      v-model:chart-type="bytesType"
      :title="t('monitoring.queue.natsCore.bytesPerSec')"
      icon="carbon:data-transfer"
      :subtitle="t('monitoring.queue.natsCore.detail.bytesSub')"
      unit="B/s"
      widget-id="NTC10003"
      signal="metrics"
      :description="t('monitoring.queue.natsCore.detail.bytesDesc')"
      :height="CHART_HEIGHT_MINI"
      :option="bytesOption"
      :loading="loading"
      show-query-bar
      :query-collapsed="true"
    />
    <TfoChartPanel
      v-model:chart-type="subsType"
      :title="t('monitoring.queue.shared.subscriptions')"
      icon="carbon:radio"
      :subtitle="t('monitoring.queue.natsCore.subscriptionsSub')"
      widget-id="NTC10012"
      signal="metrics"
      :description="t('monitoring.queue.natsCore.subscriptionsDesc')"
      :height="CHART_HEIGHT_MINI"
      :option="subscriptionsOption"
      :loading="loading"
      show-query-bar
      :query-collapsed="true"
    />
    <TfoChartPanel
      v-if="slowConsumersOption"
      v-model:chart-type="slowType"
      :title="t('monitoring.queue.shared.slowConsumers')"
      icon="carbon:warning-alt"
      :subtitle="t('monitoring.queue.natsCore.detail.slowSub')"
      widget-id="NTC10005"
      signal="metrics"
      :description="t('monitoring.queue.natsCore.detail.slowDesc')"
      :height="CHART_HEIGHT_MINI"
      :option="slowConsumersOption"
      :loading="loading"
      show-query-bar
      :query-collapsed="true"
    />
    </div>
  </TfoSectionCard>
</template>

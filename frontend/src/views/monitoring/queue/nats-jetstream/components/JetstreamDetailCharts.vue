<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
import { ref } from "vue";
import type { EChartsOption } from "echarts";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";

interface Props {
  messagesOption: EChartsOption;
  bytesOption: EChartsOption;
  pendingOption: EChartsOption;
  ackOption: EChartsOption;
  streamsOption: EChartsOption;
  loading?: boolean;
}
withDefaults(defineProps<Props>(), { loading: false });

const { t } = useI18n();
const messagesType = ref<ChartDisplayType>("area");
const bytesType = ref<ChartDisplayType>("area");
const pendingType = ref<ChartDisplayType>("line");
const ackType = ref<ChartDisplayType>("line");
const streamsType = ref<ChartDisplayType>("line");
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
        v-model:chart-type="messagesType"
        :title="t('monitoring.queue.jetstream.messagesStored')"
        icon="carbon:data-base"
        :subtitle="t('monitoring.queue.natsJetstream.detail.messagesSub')"
        unit="msg"
        widget-id="NTJ10001"
        signal="metrics"
        :description="t('monitoring.queue.natsJetstream.detail.messagesDesc')"
        :height="CHART_HEIGHT_MINI"
        :option="messagesOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        v-model:chart-type="bytesType"
        :title="t('monitoring.queue.jetstream.bytesStored')"
        icon="carbon:save"
        :subtitle="t('monitoring.queue.natsJetstream.detail.bytesSub')"
        unit="B"
        widget-id="NTJ10002"
        signal="metrics"
        :description="t('monitoring.queue.natsJetstream.detail.bytesDesc')"
        :height="CHART_HEIGHT_MINI"
        :option="bytesOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        v-model:chart-type="pendingType"
        :title="t('monitoring.queue.jetstream.pendingMessages')"
        icon="carbon:timer"
        :subtitle="t('monitoring.queue.natsJetstream.detail.pendingSub')"
        unit="msg"
        widget-id="NTJ10003"
        signal="metrics"
        :description="t('monitoring.queue.natsJetstream.detail.pendingDesc')"
        :height="CHART_HEIGHT_MINI"
        :option="pendingOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        v-model:chart-type="ackType"
        :title="t('monitoring.queue.jetstream.ackPerSec')"
        icon="carbon:checkmark-outline"
        :subtitle="t('monitoring.queue.natsJetstream.detail.ackSub')"
        unit="ack/s"
        widget-id="NTJ10004"
        signal="metrics"
        :description="t('monitoring.queue.natsJetstream.detail.ackDesc')"
        :height="CHART_HEIGHT_MINI"
        :option="ackOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        v-model:chart-type="streamsType"
        :title="t('monitoring.queue.jetstream.activeStreams')"
        icon="carbon:data-base"
        :subtitle="t('monitoring.queue.natsJetstream.detail.streamsSub')"
        widget-id="NTJ10005"
        signal="metrics"
        :description="t('monitoring.queue.natsJetstream.detail.streamsDesc')"
        :height="CHART_HEIGHT_MINI"
        :option="streamsOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

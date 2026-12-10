<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
import type { EChartsOption } from "echarts";
import { useI18n } from "vue-i18n";
import { ref } from "vue";
import { TfoChartPanel, TfoSectionCard } from "@/platform";

interface Props {
  throughputOption: EChartsOption;
  lagOption: EChartsOption;
  latencyOption: EChartsOption;
  loading?: boolean;
}
defineProps<Props>();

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
        :title="t('monitoring.queue.shared.messagesInPerSec')"
        :subtitle="t('monitoring.queue.confluent.detail.throughputSubtitle')"
        icon="carbon:flash"
        unit="msg/s"
        widget-id="CFQ10010"
        signal="metrics"
        :description="t('monitoring.queue.confluent.detailThroughputDesc')"
        :height="CHART_HEIGHT_MINI"
        :option="throughputOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('monitoring.queue.shared.consumerLag')"
        :subtitle="t('monitoring.queue.confluent.detail.lagSubtitle')"
        icon="carbon:timer"
        unit="msg"
        widget-id="CFQ10011"
        signal="metrics"
        :description="t('monitoring.queue.confluent.detailLagDesc')"
        :height="CHART_HEIGHT_MINI"
        :option="lagOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        :title="t('monitoring.queue.shared.requestLatency')"
        :subtitle="t('monitoring.queue.confluent.detail.latencySubtitle')"
        icon="carbon:time"
        unit="ms"
        widget-id="CFQ10012"
        signal="metrics"
        :description="t('monitoring.queue.kafka.requestLatencyDesc')"
        :height="CHART_HEIGHT_MINI"
        :option="latencyOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

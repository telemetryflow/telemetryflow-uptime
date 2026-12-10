<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
import { ref } from "vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { EChartsOption } from "echarts";
import { useI18n } from "vue-i18n";

defineProps<{
  throughputOption: EChartsOption;
  unackedOption: EChartsOption;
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
        widget-id="PBS10010"
        signal="metrics"
        :title="t('monitoring.queue.shared.throughput')"
        :subtitle="t('monitoring.queue.pubsub.detail.throughputSubtitle')"
        icon="carbon:flash"
        :description="t('monitoring.queue.pubsub.throughputDesc')"
        unit="msg/s"
        :option="throughputOption"
        :height="CHART_HEIGHT_MINI"
        show-query-bar
        :query-collapsed="true"
        :loading="loading"
      />
      <TfoChartPanel
        widget-id="PBS10011"
        signal="metrics"
        :title="t('monitoring.queue.shared.messagesUnacked')"
        :subtitle="t('monitoring.queue.pubsub.detail.unackedSubtitle')"
        icon="carbon:warning-alt"
        :description="t('monitoring.queue.pubsub.unackedDesc')"
        unit="msg"
        :option="unackedOption"
        :height="CHART_HEIGHT_MINI"
        show-query-bar
        :query-collapsed="true"
        :loading="loading"
      />
      <TfoChartPanel
        widget-id="PBS10012"
        signal="metrics"
        :title="t('monitoring.queue.shared.requestLatency')"
        :subtitle="t('monitoring.queue.pubsub.detail.latencySubtitle')"
        icon="carbon:time"
        :description="t('monitoring.queue.pubsub.latencyDesc')"
        unit="ms"
        :option="latencyOption"
        :height="CHART_HEIGHT_MINI"
        show-query-bar
        :query-collapsed="true"
        :loading="loading"
      />
    </div>
  </TfoSectionCard>
</template>

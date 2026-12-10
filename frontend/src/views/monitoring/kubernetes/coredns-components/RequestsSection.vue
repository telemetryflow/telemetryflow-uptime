<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  requestsPerSec: ChartSeries[];
  responsesByRcode: ChartSeries[];
  upstreamRequests: ChartSeries[];
  loading?: boolean;
}>();

const collapsed = ref(false);
const { t } = useI18n();

const requestsPerSecSeries = computed(() => withK8sColors(props.requestsPerSec));
const responsesByRcodeSeries = computed(() => withK8sColors(props.responsesByRcode));
const upstreamRequestsSeries = computed(() => withK8sColors(props.upstreamRequests));

function toLineOption(series: ChartSeries[]): EChartsOption {
  return {
    xAxis: { type: 'time' },
    yAxis: { type: 'value' },
    series: series.map((s) => ({
      type: 'line' as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
      smooth: true,
    })),
  };
}

const requestsPerSecOption = computed<EChartsOption>(() => toLineOption(requestsPerSecSeries.value));
const responsesByRcodeOption = computed<EChartsOption>(() => toLineOption(responsesByRcodeSeries.value));
const upstreamRequestsOption = computed<EChartsOption>(() => toLineOption(upstreamRequestsSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.coredns.sectionRequests')"
    icon="chart-line"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-primary"><span class="badge-number">3</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10153"
          signal="metrics"
          icon="chart-line"
          unit="req/s"
          :title="t('monitoring.kubernetes.coredns.reqPerSec')"
          :subtitle="t('monitoring.kubernetes.coredns.reqPerSecSubtitle')"
          :description="t('monitoring.kubernetes.coredns.reqPerSec')"
          :option="requestsPerSecOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10154"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.coredns.respByRcode')"
          :subtitle="t('monitoring.kubernetes.coredns.respByRcodeSubtitle')"
          :description="t('monitoring.kubernetes.coredns.respByRcode')"
          :option="responsesByRcodeOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
      <TfoChartPanel
        widget-id="K8S10155"
        signal="metrics"
        icon="chart-line"
        unit="req/s"
        :title="t('monitoring.kubernetes.coredns.upstreamReq')"
        :subtitle="t('monitoring.kubernetes.coredns.upstreamReqSubtitle')"
        :description="t('monitoring.kubernetes.coredns.upstreamReq')"
        :option="upstreamRequestsOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/coredns-components/RequestsSection.scss"></style>

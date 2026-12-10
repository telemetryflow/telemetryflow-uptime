<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import { withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  cpuUsage: ChartSeries[];
  memoryUsage: ChartSeries[];
  loading?: boolean;
}>();

const collapsed = ref(false);
const { t } = useI18n();

const cpuSeries = computed(() => withK8sColors(props.cpuUsage));
const memorySeries = computed(() => withK8sColors(props.memoryUsage));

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

const cpuOption = computed<EChartsOption>(() => toLineOption(cpuSeries.value));
const memoryOption = computed<EChartsOption>(() => toLineOption(memorySeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.coredns.sectionResources')"
    icon="chip"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-success"><span class="badge-number">2</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10151"
          signal="metrics"
          icon="chart-line"
          unit="mC"
          :title="t('monitoring.kubernetes.coredns.cpuUsage')"
          :subtitle="t('monitoring.kubernetes.coredns.cpuUsageSubtitle')"
          :description="t('monitoring.kubernetes.coredns.cpuUsage')"
          :option="cpuOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10152"
          signal="metrics"
          icon="chart-line"
          unit="MiB"
          :title="t('monitoring.kubernetes.coredns.memUsage')"
          :subtitle="t('monitoring.kubernetes.coredns.memUsageSubtitle')"
          :description="t('monitoring.kubernetes.coredns.memUsage')"
          :option="memoryOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/coredns-components/ResourcesSection.scss"></style>

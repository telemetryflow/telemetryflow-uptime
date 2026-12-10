<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoChartPanel } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  storageByClass: ChartSeries[];
  capacityByClass: ChartSeries[];
  usageByNamespace: ChartSeries[];
  inodesMetrics: ChartSeries[];
}>();

const collapsed = ref(false);
const { t } = useI18n();

const storageByClassSeries = computed(() => withK8sColors(props.storageByClass));
const capacityByClassSeries = computed(() => withK8sColors(props.capacityByClass));
const usageByNamespaceSeries = computed(() => withK8sColors(props.usageByNamespace));
const inodesSeries = computed(() => withK8sColors(props.inodesMetrics));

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

const storageByClassOption = computed<EChartsOption>(() => toLineOption(storageByClassSeries.value));
const capacityByClassOption = computed<EChartsOption>(() => toLineOption(capacityByClassSeries.value));
const usageByNamespaceOption = computed<EChartsOption>(() => toLineOption(usageByNamespaceSeries.value));
const inodesOption = computed<EChartsOption>(() => toLineOption(inodesSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.pv.sectionStorage')"
    icon="folder-details"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-info"><span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>

    <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10147"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.pv.countByClass')"
          :subtitle="t('monitoring.kubernetes.pv.countByClassSubtitle')"
          :description="t('monitoring.kubernetes.pv.countByClass')"
          :option="storageByClassOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10148"
          signal="metrics"
          icon="chart-line"
          unit="B"
          :title="t('monitoring.kubernetes.pv.capacityByClass')"
          :subtitle="t('monitoring.kubernetes.pv.capacityByClassSubtitle')"
          :description="t('monitoring.kubernetes.pv.capacityByClass')"
          :option="capacityByClassOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10149"
          signal="metrics"
          icon="chart-line"
          unit="B"
          :title="t('monitoring.kubernetes.pv.usageByNs')"
          :subtitle="t('monitoring.kubernetes.pv.usageByNsSubtitle')"
          :description="t('monitoring.kubernetes.pv.usageByNs')"
          :option="usageByNamespaceOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10150"
          signal="metrics"
          icon="chart-line"
          :title="t('monitoring.kubernetes.pv.inodesByNs')"
          :subtitle="t('monitoring.kubernetes.pv.inodesByNsSubtitle')"
          :description="t('monitoring.kubernetes.pv.inodesByNs')"
          :option="inodesOption"
          :loading="false"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/pv-components/StorageSection.scss"></style>

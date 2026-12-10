<script setup lang="ts">
/**
 * SIN Resource USE Charts — the 4 USE resource trend graphs (SIN10001-4:
 * CPU / Memory / Disk / Network) for the selected service, grouped in ONE
 * TfoSectionCard (grid grid--2). Series come from the real per-application
 * trends (GetServiceApplicationTrendsQuery); zero-baseline when empty.
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { ServiceResourceTrends } from "@/api/service-intelligence";

const props = defineProps<{
  trends: ServiceResourceTrends;
  loading: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);

const COLORS = {
  cpu: "#3b82f6",
  memory: "#06b6d4",
  disk: "#f59e0b",
  network: "#22c55e",
} as const;

const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };

function buildLineOption(
  name: string,
  data: [number, number][],
  color: string,
): EChartsOption {
  return {
    xAxis: {
      type: "time",
      axisLine: axisLineStyle,
      axisLabel: { ...axisLabelStyle },
    },
    yAxis: {
      type: "value",
      min: 0,
      splitLine: splitLineStyle,
      axisLabel: { ...axisLabelStyle },
    },
    series: [
      {
        name,
        type: "line",
        smooth: true,
        showSymbol: false,
        connectNulls: true,
        data,
        color,
        lineStyle: { width: 2 },
        areaStyle: { opacity: 0.08 },
      },
    ],
  };
}

const cpuOption = computed(() =>
  buildLineOption(t("monitoring.serviceIntelligence.resources.chart.cpu.title"), props.trends.cpu ?? [], COLORS.cpu),
);
const memoryOption = computed(() =>
  buildLineOption(t("monitoring.serviceIntelligence.resources.chart.memory.title"), props.trends.memory ?? [], COLORS.memory),
);
const diskOption = computed(() =>
  buildLineOption(t("monitoring.serviceIntelligence.resources.chart.disk.title"), props.trends.disk ?? [], COLORS.disk),
);
const networkOption = computed(() =>
  buildLineOption(t("monitoring.serviceIntelligence.resources.chart.network.title"), props.trends.network ?? [], COLORS.network),
);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.shared.resourceUsageTrends')"
    icon="carbon:meter"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-success">
        <span class="badge-number">4</span>
        {{ t('monitoring.serviceIntelligence.resources.graphs') }}
      </span>
    </template>

    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="SIN10001"
        signal="metrics"
        icon="carbon:chip"
        unit="mCores"
        :title="t('monitoring.serviceIntelligence.resources.chart.cpu.title')"
        :subtitle="t('monitoring.serviceIntelligence.resources.chart.cpu.subtitle')"
        :description="t('monitoring.serviceIntelligence.resources.chart.cpu.description')"
        :option="cpuOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="SIN10002"
        signal="metrics"
        icon="ph:memory-fill"
        unit="Mi"
        :title="t('monitoring.serviceIntelligence.resources.chart.memory.title')"
        :subtitle="t('monitoring.serviceIntelligence.resources.chart.memory.subtitle')"
        :description="t('monitoring.serviceIntelligence.resources.chart.memory.description')"
        :option="memoryOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="SIN10003"
        signal="metrics"
        icon="carbon:data-volume"
        unit="Mi"
        :title="t('monitoring.serviceIntelligence.resources.chart.disk.title')"
        :subtitle="t('monitoring.serviceIntelligence.resources.chart.disk.subtitle')"
        :description="t('monitoring.serviceIntelligence.resources.chart.disk.description')"
        :option="diskOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="SIN10004"
        signal="metrics"
        icon="carbon:network-3"
        unit="B/s"
        :title="t('monitoring.serviceIntelligence.resources.chart.network.title')"
        :subtitle="t('monitoring.serviceIntelligence.resources.chart.network.subtitle')"
        :description="t('monitoring.serviceIntelligence.resources.chart.network.description')"
        :option="networkOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

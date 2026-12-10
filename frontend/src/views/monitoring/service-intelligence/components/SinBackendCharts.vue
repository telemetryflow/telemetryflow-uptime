<script setup lang="ts">
/**
 * SIN Backend Charts — the Backends-tab graphs (SIN10016-17: Request Rate by
 * backend + Latency by backend), grouped in ONE TfoSectionCard (grid grid--2).
 * All values are REAL (trace-derived per-backend metrics); backends whose value
 * is null are skipped (never fabricated), zero-baseline when the service has no
 * backing stores.
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { ServiceBackend } from "@/api/service-intelligence";

const props = defineProps<{
  backends: ServiceBackend[];
  loading: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);

const COLORS = {
  requestRate: "#8b5cf6",
  latency: "#06b6d4",
} as const;

const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };

function buildBarOption(
  name: string,
  rows: { label: string; value: number }[],
  color: string,
): EChartsOption {
  const ordered = [...rows].reverse();
  return {
    xAxis: {
      type: "value",
      min: 0,
      splitLine: splitLineStyle,
      axisLabel: { ...axisLabelStyle },
    },
    yAxis: {
      type: "category",
      data: ordered.map((r) => r.label),
      axisLine: axisLineStyle,
      axisLabel: { ...axisLabelStyle },
    },
    series: [
      {
        name,
        type: "bar",
        barWidth: "60%",
        data: ordered.map((r) => r.value),
        color,
        itemStyle: { borderRadius: [0, 4, 4, 0] },
      },
    ],
  };
}

const requestRateOption = computed<EChartsOption>(() =>
  buildBarOption(
    t("monitoring.serviceIntelligence.backends.chart.requestRate.title"),
    props.backends
      .filter((b) => b.requestRate != null)
      .map((b) => ({ label: b.name, value: Number(Number(b.requestRate).toFixed(2)) })),
    COLORS.requestRate,
  ),
);

const latencyOption = computed<EChartsOption>(() =>
  buildBarOption(
    t("monitoring.serviceIntelligence.backends.chart.latency.title"),
    props.backends
      .filter((b) => b.latency != null)
      .map((b) => ({ label: b.name, value: Number(Number(b.latency).toFixed(1)) })),
    COLORS.latency,
  ),
);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.serviceIntelligence.backends.chartsTitle')"
    icon="carbon:chart-multitype"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-success">
        <span class="badge-number">2</span>
        {{ t('monitoring.serviceIntelligence.backends.graphs') }}
      </span>
    </template>

    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="SIN10016"
        signal="traces"
        icon="carbon:meter"
        unit="req/min"
        :title="t('monitoring.serviceIntelligence.backends.chart.requestRate.title')"
        :subtitle="t('monitoring.serviceIntelligence.backends.chart.requestRate.subtitle')"
        :description="t('monitoring.serviceIntelligence.backends.chart.requestRate.description')"
        :option="requestRateOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="SIN10017"
        signal="traces"
        icon="carbon:time"
        unit="ms"
        :title="t('monitoring.serviceIntelligence.backends.chart.latency.title')"
        :subtitle="t('monitoring.serviceIntelligence.backends.chart.latency.subtitle')"
        :description="t('monitoring.serviceIntelligence.backends.chart.latency.description')"
        :option="latencyOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

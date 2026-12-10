<script setup lang="ts">
/**
 * SIN RED Charts — the 3 realtime RED trend graphs (SIN10005-7: Request rate /
 * Error rate / Latency) for the selected service, grouped in ONE TfoSectionCard
 * (grid grid--2). Series come from the real trace-derived RED time-series
 * (GetServiceTraceMetricsQuery); zero-baseline when empty — never fabricated.
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { ServiceRedTimeSeries } from "@/api/service-intelligence";

const props = defineProps<{
  timeSeries: ServiceRedTimeSeries;
  loading: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);

const COLORS = {
  requestRate: "#3b82f6",
  errorRate: "#ef4444",
  latency: "#f59e0b",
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
    tooltip: { trigger: "axis" },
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

const requestRateOption = computed(() =>
  buildLineOption(
    t("monitoring.serviceIntelligence.redUse.chart.requestRate.title"),
    props.timeSeries.requestRate ?? [],
    COLORS.requestRate,
  ),
);
const errorRateOption = computed(() =>
  buildLineOption(
    t("monitoring.serviceIntelligence.redUse.chart.errorRate.title"),
    props.timeSeries.errorRate ?? [],
    COLORS.errorRate,
  ),
);
const latencyOption = computed(() =>
  buildLineOption(
    t("monitoring.serviceIntelligence.redUse.chart.latency.title"),
    props.timeSeries.latency ?? [],
    COLORS.latency,
  ),
);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.serviceIntelligence.redUse.redTitle')"
    icon="carbon:meter"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-primary">
        <span class="badge-number">3</span>
        {{ t('monitoring.serviceIntelligence.redUse.graphs') }}
      </span>
    </template>

    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="SIN10005"
        signal="traces"
        icon="carbon:meter"
        unit="req/min"
        :title="t('monitoring.serviceIntelligence.redUse.chart.requestRate.title')"
        :subtitle="t('monitoring.serviceIntelligence.redUse.chart.requestRate.subtitle')"
        :description="t('monitoring.serviceIntelligence.redUse.chart.requestRate.description')"
        :option="requestRateOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="SIN10006"
        signal="traces"
        icon="carbon:error-filled"
        unit="%"
        :title="t('monitoring.serviceIntelligence.redUse.chart.errorRate.title')"
        :subtitle="t('monitoring.serviceIntelligence.redUse.chart.errorRate.subtitle')"
        :description="t('monitoring.serviceIntelligence.redUse.chart.errorRate.description')"
        :option="errorRateOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>

    <!-- Latency — full width (SIN10007) -->
    <div class="grid" style="margin-top: 16px">
      <TfoChartPanel
        widget-id="SIN10007"
        signal="traces"
        icon="carbon:time"
        unit="ms"
        :title="t('monitoring.serviceIntelligence.redUse.chart.latency.title')"
        :subtitle="t('monitoring.serviceIntelligence.redUse.chart.latency.subtitle')"
        :description="t('monitoring.serviceIntelligence.redUse.chart.latency.description')"
        :option="latencyOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

<script setup lang="ts">
/**
 * SIN Discover Charts — the Discover-tab overview graphs (SIN10010-11:
 * Service Health Distribution + Top Services by Request Rate), grouped in ONE
 * TfoSectionCard (grid grid--2). All values are REAL, derived from the already
 * fetched `services` list + discover `stats`; zero-baseline when empty.
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { ServiceNode } from "@/api/service-intelligence";

interface DiscoverStatValues {
  totalServices: number;
  healthyServices: number;
  degradedServices: number;
  unhealthyServices: number;
  totalDependencies: number;
  avgErrorRate: number;
}

const props = defineProps<{
  services: ServiceNode[];
  stats: DiscoverStatValues;
  loading: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);

const COLORS = {
  healthy: "#22c55e",
  degraded: "#f59e0b",
  unhealthy: "#ef4444",
  unknown: "#64748b",
  requestRate: "#3b82f6",
} as const;

const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };

// ── Health distribution (SIN10010) — one bar per status, real counts ──────────
const unknownServices = computed(() =>
  Math.max(
    0,
    props.stats.totalServices -
      props.stats.healthyServices -
      props.stats.degradedServices -
      props.stats.unhealthyServices,
  ),
);

const healthOption = computed<EChartsOption>(() => ({
  xAxis: {
    type: "category",
    data: [
      t("monitoring.serviceIntelligence.discover.statusLabel.healthy"),
      t("monitoring.serviceIntelligence.discover.statusLabel.degraded"),
      t("monitoring.serviceIntelligence.discover.statusLabel.unhealthy"),
      t("monitoring.serviceIntelligence.discover.statusLabel.unknown"),
    ],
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
      name: t("monitoring.serviceIntelligence.discover.chart.health.title"),
      type: "bar",
      barWidth: "46%",
      data: [
        { value: props.stats.healthyServices, itemStyle: { color: COLORS.healthy } },
        { value: props.stats.degradedServices, itemStyle: { color: COLORS.degraded } },
        { value: props.stats.unhealthyServices, itemStyle: { color: COLORS.unhealthy } },
        { value: unknownServices.value, itemStyle: { color: COLORS.unknown } },
      ],
      itemStyle: { borderRadius: [4, 4, 0, 0] },
    },
  ],
}));

// ── Top services by request rate (SIN10011) — top 10, horizontal bar ──────────
const topServices = computed(() =>
  [...props.services]
    .sort((a, b) => (b.metrics?.requestRate ?? 0) - (a.metrics?.requestRate ?? 0))
    .slice(0, 10),
);

const requestRateOption = computed<EChartsOption>(() => {
  const rows = [...topServices.value].reverse();
  return {
    xAxis: {
      type: "value",
      min: 0,
      splitLine: splitLineStyle,
      axisLabel: { ...axisLabelStyle },
    },
    yAxis: {
      type: "category",
      data: rows.map((s) => s.displayName || s.name),
      axisLine: axisLineStyle,
      axisLabel: { ...axisLabelStyle },
    },
    series: [
      {
        name: t("monitoring.serviceIntelligence.discover.chart.requestRate.title"),
        type: "bar",
        barWidth: "60%",
        data: rows.map((s) => Number(Number(s.metrics?.requestRate ?? 0).toFixed(2))),
        color: COLORS.requestRate,
        itemStyle: { borderRadius: [0, 4, 4, 0] },
      },
    ],
  };
});
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.serviceIntelligence.discover.chartsTitle')"
    icon="carbon:chart-multitype"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-success">
        <span class="badge-number">2</span>
        {{ t('monitoring.serviceIntelligence.discover.graphs') }}
      </span>
    </template>

    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="SIN10010"
        chart-type="bar"
        signal="metrics"
        icon="carbon:health-cross"
        unit="services"
        :title="t('monitoring.serviceIntelligence.discover.chart.health.title')"
        :subtitle="t('monitoring.serviceIntelligence.discover.chart.health.subtitle')"
        :description="t('monitoring.serviceIntelligence.discover.chart.health.description')"
        :option="healthOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="SIN10011"
        chart-type="bar"
        signal="traces"
        icon="carbon:meter"
        unit="req/s"
        :title="t('monitoring.serviceIntelligence.discover.chart.requestRate.title')"
        :subtitle="t('monitoring.serviceIntelligence.discover.chart.requestRate.subtitle')"
        :description="t('monitoring.serviceIntelligence.discover.chart.requestRate.description')"
        :option="requestRateOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

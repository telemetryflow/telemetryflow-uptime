<script setup lang="ts">
/**
 * SIN Correlation Charts — the block-3 summary graph for the Correlation tab.
 *
 * The Correlation payload carries no time-series (only graph + logs + stat), so
 * the mandatory chart block is a REAL summary derived from the correlated logs:
 * the log-severity distribution (SIN10030), bucketed by OTEL severity number.
 * Zero-baseline (empty bars) when no logs exist — never fabricated. Grouped in
 * exactly ONE TfoSectionCard (single full-width chart → single-column section).
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { ServiceCorrelatedLog } from "@/api/service-intelligence";

const props = defineProps<{
  logs: ServiceCorrelatedLog[];
  loading: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);

// OTEL severity buckets (severityNumber ranges) → label key + colour.
const BUCKETS = [
  { key: "fatal", min: 21, color: "#7c3aed" },
  { key: "error", min: 17, color: "#ef4444" },
  { key: "warn", min: 13, color: "#f59e0b" },
  { key: "info", min: 9, color: "#3b82f6" },
  { key: "debug", min: 5, color: "#10b981" },
  { key: "trace", min: 1, color: "#94a3b8" },
] as const;

function bucketOf(severityNumber: number): (typeof BUCKETS)[number]["key"] {
  for (const b of BUCKETS) {
    if (severityNumber >= b.min) return b.key;
  }
  return "trace";
}

const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };

const severityOption = computed<EChartsOption>(() => {
  const counts: Record<string, number> = {
    fatal: 0,
    error: 0,
    warn: 0,
    info: 0,
    debug: 0,
    trace: 0,
  };
  for (const log of props.logs) {
    counts[bucketOf(log.severityNumber)] += 1;
  }
  return {
    xAxis: {
      type: "category",
      data: BUCKETS.map((b) =>
        t(`monitoring.serviceIntelligence.correlation.severityBucket.${b.key}`),
      ),
      axisLine: axisLineStyle,
      axisLabel: { ...axisLabelStyle },
    },
    yAxis: {
      type: "value",
      min: 0,
      minInterval: 1,
      splitLine: splitLineStyle,
      axisLabel: { ...axisLabelStyle },
    },
    series: [
      {
        name: t("monitoring.serviceIntelligence.correlation.chart.severity.title"),
        type: "bar",
        barMaxWidth: 48,
        data: BUCKETS.map((b) => ({
          value: counts[b.key],
          itemStyle: { color: b.color, borderRadius: [4, 4, 0, 0] },
        })),
      },
    ],
  };
});
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.serviceIntelligence.correlation.chartsTitle')"
    icon="carbon:chart-histogram"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-primary">
        <span class="badge-number">1</span>
        {{ t('monitoring.serviceIntelligence.correlation.graphs') }}
      </span>
    </template>

    <TfoChartPanel
      widget-id="SIN10030"
      signal="logs"
      icon="carbon:catalog"
      :title="t('monitoring.serviceIntelligence.correlation.chart.severity.title')"
      :subtitle="t('monitoring.serviceIntelligence.correlation.chart.severity.subtitle')"
      :description="t('monitoring.serviceIntelligence.correlation.chart.severity.description')"
      :option="severityOption"
      :loading="loading"
      show-query-bar
      :query-collapsed="true"
    />
  </TfoSectionCard>
</template>

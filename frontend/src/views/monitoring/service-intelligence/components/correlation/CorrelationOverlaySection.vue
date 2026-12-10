<script setup lang="ts">
/**
 * CorrelationOverlaySection — every correlated signal drawn on ONE shared time
 * axis, min-max normalized to 0..100 so heterogeneous units (ms, %, B/s, mCPU…)
 * are directly comparable. This is the "see them move together" view that makes
 * cross-signal correlation legible at a glance. Grouped in exactly one
 * TfoSectionCard (single full-width chart → single-column section).
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoChartPanel, TfoSectionCard, TfoEmptyState } from "@/platform";
import type { OverlaySeries } from "../../correlation/useCorrelationHub";

const props = defineProps<{
  series: OverlaySeries[];
  primaryKey: string;
  loading: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);

const SOURCE_COLORS: Record<string, string> = {
  traces: "#8b5cf6",
  logs: "#f59e0b",
  network: "#06b6d4",
  infra: "#22c55e",
  agent: "#ec4899",
};

const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };

const option = computed<EChartsOption>(() => ({
  tooltip: {
    trigger: "axis",
    valueFormatter: (v) => (typeof v === "number" ? `${v.toFixed(1)}%` : String(v)),
  },
  xAxis: {
    type: "time",
    axisLabel: { ...axisLabelStyle },
    axisLine: { lineStyle: { color: "rgba(148,163,184,0.3)" } },
  },
  yAxis: {
    type: "value",
    min: 0,
    max: 100,
    name: t("monitoring.serviceIntelligence.correlation.hub.normalizedAxis"),
    nameTextStyle: { color: "#94a3b8", fontSize: 10 },
    splitLine: splitLineStyle,
    axisLabel: { ...axisLabelStyle, formatter: "{value}%" },
  },
  series: props.series.map((s) => ({
    name: s.label,
    type: "line" as const,
    showSymbol: false,
    smooth: true,
    lineStyle: {
      width: s.key === props.primaryKey ? 3 : 1.5,
      opacity: props.primaryKey && s.key !== props.primaryKey ? 0.65 : 1,
      color: SOURCE_COLORS[s.source] ?? "#94a3b8",
    },
    emphasis: { focus: "series" },
    data: s.points,
  })),
}));

const hasData = computed(() => props.series.some((s) => s.points.length > 0));
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="collapsed"
    :title="t('monitoring.serviceIntelligence.correlation.hub.overlayTitle')"
    icon="carbon:chart-multitype"
  >
    <template #actions>
      <span class="section-badge badge-primary">
        <span class="badge-number">{{ series.length }}</span>
        {{ t('monitoring.serviceIntelligence.correlation.hub.signals') }}
      </span>
    </template>

    <TfoChartPanel
      v-if="hasData"
      widget-id="SIN10031"
      signal="metrics"
      icon="carbon:chart-multitype"
      unit="%"
      :title="t('monitoring.serviceIntelligence.correlation.hub.overlayTitle')"
      :subtitle="t('monitoring.serviceIntelligence.correlation.hub.overlaySubtitle')"
      :description="t('monitoring.serviceIntelligence.correlation.hub.overlayDescription')"
      :option="option"
      :loading="loading"
      show-query-bar
      :query-collapsed="true"
    />
    <TfoEmptyState
      v-else
      icon="carbon:chart-multitype"
      :title="t('monitoring.serviceIntelligence.correlation.hub.noSignals.title')"
      :description="t('monitoring.serviceIntelligence.correlation.hub.noSignals.description')"
    />
  </TfoSectionCard>
</template>

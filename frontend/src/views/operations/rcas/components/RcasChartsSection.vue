<script setup lang="ts">
// RcasChartsSection — 2-column analytics for the RCA Reports page, rendered
// after the filter bar. Two BAR charts (default chart-type "bar") grouped in a
// single TfoSectionCard: RCAs by Status (ALR10010) and RCAs by Incident
// Severity (ALR10011). Counts derive from the filtered rows so the charts track
// the active filter.
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";
import type { RcaRow } from "../useRcasData";

const props = defineProps<{
  rows: RcaRow[];
  loading?: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);
const statusChartType = ref<ChartDisplayType>("bar");
const severityChartType = ref<ChartDisplayType>("bar");

const STATUS_COLORS: Record<string, string> = {
  completed: "#22c55e",
  failed: "#ef4444",
  running: "#f59e0b",
  pending: "#3b82f6",
};
const SEVERITY_COLORS: Record<string, string> = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#f59e0b",
  low: "#3b82f6",
  info: "#64748b",
};

function countBy(key: (r: RcaRow) => string): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of props.rows) {
    const k = key(r) || "unknown";
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return m;
}

function barOption(
  counts: Map<string, number>,
  colors: Record<string, string>,
): EChartsOption {
  const cats = [...counts.keys()];
  // NO grid/legend/dataZoom (TfoChart injects the TFO standard stack).
  return {
    tooltip: { trigger: "axis" },
    xAxis: {
      type: "category",
      data: cats,
      axisLine: { lineStyle: { color: "rgba(148,163,184,0.3)" } },
      axisLabel: { color: "#94a3b8", fontSize: 10 },
    },
    yAxis: {
      type: "value",
      minInterval: 1,
      splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } },
      axisLabel: { color: "#94a3b8", fontSize: 10 },
    },
    series: [
      {
        type: "bar",
        data: cats.map((c) => ({
          value: counts.get(c) ?? 0,
          itemStyle: { color: colors[c] ?? "#6366f1" },
        })),
        barMaxWidth: 36,
      },
    ],
  };
}

const statusOption = computed<EChartsOption>(() =>
  barOption(countBy((r) => r.status), STATUS_COLORS),
);
const severityOption = computed<EChartsOption>(() =>
  barOption(countBy((r) => r.incidentSeverity ?? "info"), SEVERITY_COLORS),
);

const statusQueries = computed<QueryRow[]>(() => [
  {
    label: t("operations.rcas.charts.byStatus.title"),
    color: "#6366f1",
    query: "FETCH rca_analyses AGGREGATE count BY status",
    enabled: true,
  },
]);
const severityQueries = computed<QueryRow[]>(() => [
  {
    label: t("operations.rcas.charts.bySeverity.title"),
    color: "#6366f1",
    query: "FETCH rca_analyses AGGREGATE count BY incident_severity",
    enabled: true,
  },
]);
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="collapsed"
    :title="t('operations.rcas.charts.sectionTitle')"
    icon="chart-bar"
  >
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="ALR10010"
        v-model:chart-type="statusChartType"
        signal="alerts"
        icon="chart-bar"
        unit="count"
        :title="t('operations.rcas.charts.byStatus.title')"
        :subtitle="t('operations.rcas.charts.byStatus.subtitle')"
        :description="t('operations.rcas.charts.byStatus.description')"
        :option="statusOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
        :queries="statusQueries"
      />
      <TfoChartPanel
        widget-id="ALR10011"
        v-model:chart-type="severityChartType"
        signal="alerts"
        icon="chart-bar"
        unit="count"
        :title="t('operations.rcas.charts.bySeverity.title')"
        :subtitle="t('operations.rcas.charts.bySeverity.subtitle')"
        :description="t('operations.rcas.charts.bySeverity.description')"
        :option="severityOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
        :queries="severityQueries"
      />
    </div>
  </TfoSectionCard>
</template>

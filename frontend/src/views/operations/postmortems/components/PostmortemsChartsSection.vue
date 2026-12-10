<script setup lang="ts">
// PostmortemsChartsSection — 2-column analytics for the Postmortems page,
// rendered after the filter section. Two BAR charts (default chart-type "bar")
// grouped in a single TfoSectionCard: Postmortems by Status (ALR10012) and
// Postmortems by Severity (ALR10013). Counts derive from the loaded (server-
// filtered) postmortems list so the charts track the active status filter.
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoSectionCard } from "@/platform";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";
import type { EChartsOption } from "echarts";
import type { Postmortem } from "@/api/alerting";

const props = defineProps<{
  postmortems: Postmortem[];
  loading?: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);
const statusChartType = ref<ChartDisplayType>("bar");
const severityChartType = ref<ChartDisplayType>("bar");

const STATUS_COLORS: Record<string, string> = {
  draft: "#3b82f6",
  in_review: "#f59e0b",
  published: "#22c55e",
};
const SEVERITY_COLORS: Record<string, string> = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#f59e0b",
  low: "#3b82f6",
  info: "#64748b",
};

function countBy(key: (pm: Postmortem) => string): Map<string, number> {
  const m = new Map<string, number>();
  for (const pm of props.postmortems) {
    const k = key(pm) || "unknown";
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
  barOption(countBy((pm) => pm.status), STATUS_COLORS),
);
const severityOption = computed<EChartsOption>(() =>
  barOption(countBy((pm) => pm.severity ?? "info"), SEVERITY_COLORS),
);

const statusQueries = computed<QueryRow[]>(() => [
  {
    label: t("operations.postmortems.charts.byStatus.title"),
    color: "#6366f1",
    query: "FETCH postmortems AGGREGATE count BY status",
    enabled: true,
  },
]);
const severityQueries = computed<QueryRow[]>(() => [
  {
    label: t("operations.postmortems.charts.bySeverity.title"),
    color: "#6366f1",
    query: "FETCH postmortems AGGREGATE count BY severity",
    enabled: true,
  },
]);
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="collapsed"
    :title="t('operations.postmortems.charts.sectionTitle')"
    icon="chart-bar"
  >
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="ALR10012"
        v-model:chart-type="statusChartType"
        signal="alerts"
        icon="chart-bar"
        unit="count"
        :title="t('operations.postmortems.charts.byStatus.title')"
        :subtitle="t('operations.postmortems.charts.byStatus.subtitle')"
        :description="t('operations.postmortems.charts.byStatus.description')"
        :option="statusOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
        :queries="statusQueries"
      />
      <TfoChartPanel
        widget-id="ALR10013"
        v-model:chart-type="severityChartType"
        signal="alerts"
        icon="chart-bar"
        unit="count"
        :title="t('operations.postmortems.charts.bySeverity.title')"
        :subtitle="t('operations.postmortems.charts.bySeverity.subtitle')"
        :description="t('operations.postmortems.charts.bySeverity.description')"
        :option="severityOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
        :queries="severityQueries"
      />
    </div>
  </TfoSectionCard>
</template>

<script setup lang="ts">
/**
 * ErrorCharts — 4 charts (BarChart + Donut) for the Error Tracking overview,
 * Home-Overview style. All series are derived client-side from the issues list
 * (no extra query). Grouped in ONE TfoSectionCard. Registered as ERR10001–ERR10004.
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { ErrorIssue, IssueLevel, IssueState } from "@/api/error-tracking";

const props = defineProps<{
  issues: ErrorIssue[];
  loading: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);

// Bar charts default to "bar" (toggle-able bar/line/area, TFO standard).
const overTimeType = ref<ChartDisplayType>("bar");
const serviceType = ref<ChartDisplayType>("bar");

const LEVEL_COLORS: Record<IssueLevel, string> = {
  fatal: "#7f1d1d",
  error: "#ef4444",
  warning: "#f59e0b",
  info: "#3b82f6",
  debug: "#64748b",
};
const STATE_COLORS: Record<IssueState, string> = {
  unresolved: "#ef4444",
  regressed: "#f59e0b",
  resolved: "#22c55e",
  ignored: "#64748b",
  archived: "#94a3b8",
};

const axisLine = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLine = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabel = { color: "#94a3b8", fontSize: 10 };

function countBy<T extends string>(items: T[]): Map<T, number> {
  const m = new Map<T, number>();
  for (const it of items) m.set(it, (m.get(it) ?? 0) + 1);
  return m;
}

// ── ERR10001 — Events over time (bar, hourly, summed trend24h) ────────────────
const overTimeOption = computed<EChartsOption>(() => {
  const buckets = new Array(24).fill(0);
  let any = false;
  for (const issue of props.issues) {
    const trend = issue.trend24h ?? [];
    for (let i = 0; i < trend.length && i < 24; i++) {
      buckets[i] += trend[i] ?? 0;
      if (trend[i]) any = true;
    }
  }
  if (!any) return {};
  const labels = buckets.map((_, i) => `-${23 - i}h`);
  return {
    xAxis: { type: "category", data: labels, axisLine, axisLabel: { ...axisLabel } },
    yAxis: { type: "value", splitLine, axisLabel: { ...axisLabel }, minInterval: 1 },
    series: [
      {
        name: t("monitoring.errorTracking.charts.overTime.series"),
        type: "bar",
        data: buckets,
        itemStyle: { color: "#ef4444", borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 20,
      },
    ],
  };
});

// ── ERR10002 — Issues by level (donut) ───────────────────────────────────────
const levelOption = computed<EChartsOption>(() => {
  const counts = countBy(props.issues.map((i) => i.level));
  const entries = [...counts.entries()].map(([level, value]) => ({
    name: t(`monitoring.errorTracking.level.${level}`),
    value,
    itemStyle: { color: LEVEL_COLORS[level] ?? "#64748b" },
  }));
  if (!entries.length) return {};
  return donut(entries, t("monitoring.errorTracking.charts.level.series"));
});

// ── ERR10003 — Issues by state (donut) ───────────────────────────────────────
const stateOption = computed<EChartsOption>(() => {
  const counts = countBy(props.issues.map((i) => i.state));
  const entries = [...counts.entries()].map(([state, value]) => ({
    name: t(`monitoring.errorTracking.state.${state}`),
    value,
    itemStyle: { color: STATE_COLORS[state] ?? "#64748b" },
  }));
  if (!entries.length) return {};
  return donut(entries, t("monitoring.errorTracking.charts.state.series"));
});

// ── ERR10004 — Top services by issues (bar) ──────────────────────────────────
const serviceOption = computed<EChartsOption>(() => {
  const counts = countBy(props.issues.map((i) => i.project.service).filter(Boolean));
  const services = [...counts.keys()]
    .sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0))
    .slice(0, 10);
  if (!services.length) return {};
  return {
    xAxis: { type: "category", data: services, axisLine, axisLabel: { ...axisLabel, interval: 0, rotate: services.length > 5 ? 30 : 0 } },
    yAxis: { type: "value", splitLine, axisLabel: { ...axisLabel }, minInterval: 1 },
    series: [
      {
        name: t("monitoring.errorTracking.charts.service.series"),
        type: "bar",
        data: services.map((s) => counts.get(s) ?? 0),
        itemStyle: { color: "#6366f1", borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 28,
      },
    ],
  };
});

function donut(
  data: Array<{ name: string; value: number; itemStyle: { color: string } }>,
  seriesName: string,
): EChartsOption {
  return {
    series: [
      {
        name: seriesName,
        type: "pie",
        radius: ["42%", "68%"],
        center: ["50%", "48%"],
        avoidLabelOverlap: true,
        itemStyle: { borderRadius: 4, borderColor: "transparent", borderWidth: 2 },
        label: { show: true, position: "outside", fontSize: 11, formatter: "{b}\n{d}%" },
        labelLine: { show: true, length: 8, length2: 8 },
        emphasis: { label: { show: true, fontSize: 13, fontWeight: "bold" } },
        data,
      },
    ],
  };
}
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.errorTracking.charts.sectionTitle')"
    icon="carbon:chart-multitype"
    v-model:collapsed="collapsed"
  >
    <div class="grid grid--2" style="align-items: start">
      <TfoChartPanel
        widget-id="ERR10001"
        v-model:chart-type="overTimeType"
        signal="traces"
        icon="carbon:chart-bar"
        unit="count"
        :title="t('monitoring.errorTracking.charts.overTime.title')"
        :subtitle="t('monitoring.errorTracking.charts.overTime.subtitle')"
        :description="t('monitoring.errorTracking.charts.overTime.description')"
        :option="overTimeOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="ERR10002"
        :show-type-toggle="false"
        signal="traces"
        icon="carbon:warning-alt"
        unit="count"
        :title="t('monitoring.errorTracking.charts.level.title')"
        :subtitle="t('monitoring.errorTracking.charts.level.subtitle')"
        :description="t('monitoring.errorTracking.charts.level.description')"
        :option="levelOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
    <div class="grid grid--2" style="align-items: start; margin-top: 16px">
      <TfoChartPanel
        widget-id="ERR10003"
        :show-type-toggle="false"
        signal="traces"
        icon="carbon:flag"
        unit="count"
        :title="t('monitoring.errorTracking.charts.state.title')"
        :subtitle="t('monitoring.errorTracking.charts.state.subtitle')"
        :description="t('monitoring.errorTracking.charts.state.description')"
        :option="stateOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="ERR10004"
        v-model:chart-type="serviceType"
        signal="traces"
        icon="carbon:cube"
        unit="count"
        :title="t('monitoring.errorTracking.charts.service.title')"
        :subtitle="t('monitoring.errorTracking.charts.service.subtitle')"
        :description="t('monitoring.errorTracking.charts.service.description')"
        :option="serviceOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

<script setup lang="ts">
/**
 * DeploymentCharts — 4 charts (BarChart + Donut) for the Deployments overview,
 * Home-Overview style. All series are derived client-side from the deployments
 * list (no extra query). Grouped in ONE TfoSectionCard. Registered as
 * DEP10001–DEP10004.
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { Deployment, DeploymentStatus } from "@/api/deployment-tracking";

const props = defineProps<{
  deployments: Deployment[];
  loading: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);

// Bar charts default to "bar" (toggle-able bar/line/area, TFO standard).
const overTimeType = ref<ChartDisplayType>("bar");
const providerType = ref<ChartDisplayType>("bar");

const STATUS_COLORS: Record<DeploymentStatus, string> = {
  queued: "#64748b",
  running: "#3b82f6",
  success: "#22c55e",
  failed: "#ef4444",
  rolled_back: "#f59e0b",
};
const BAR_COLOR = "#6366f1";
const ENV_COLORS = ["#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4", "#ef4444"];

const axisLine = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLine = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabel = { color: "#94a3b8", fontSize: 10 };

function dayKey(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function countBy<T extends string>(items: T[]): Map<T, number> {
  const m = new Map<T, number>();
  for (const it of items) m.set(it, (m.get(it) ?? 0) + 1);
  return m;
}

// ── DEP10001 — Deployments over time (bar, per day) ──────────────────────────
const overTimeOption = computed<EChartsOption>(() => {
  const counts = countBy(
    props.deployments.map((d) => dayKey(d.startedAt ?? d.createdAt)).filter(Boolean),
  );
  const days = [...counts.keys()].sort();
  if (!days.length) return {};
  return {
    xAxis: { type: "category", data: days, axisLine, axisLabel: { ...axisLabel } },
    yAxis: { type: "value", splitLine, axisLabel: { ...axisLabel }, minInterval: 1 },
    series: [
      {
        name: t("operations.deployments.charts.overTime.series"),
        type: "bar",
        data: days.map((d) => counts.get(d) ?? 0),
        itemStyle: { color: BAR_COLOR, borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 28,
      },
    ],
  };
});

// ── DEP10002 — Status distribution (donut) ───────────────────────────────────
const statusOption = computed<EChartsOption>(() => {
  const counts = countBy(props.deployments.map((d) => d.status));
  const entries = [...counts.entries()].map(([status, value]) => ({
    name: t(`operations.deployments.status.${status}`),
    value,
    itemStyle: { color: STATUS_COLORS[status] ?? "#64748b" },
  }));
  if (!entries.length) return {};
  return donut(entries, t("operations.deployments.charts.status.series"));
});

// ── DEP10003 — By provider (bar) ─────────────────────────────────────────────
const providerOption = computed<EChartsOption>(() => {
  const counts = countBy(props.deployments.map((d) => d.provider));
  const providers = [...counts.keys()].sort((a, b) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
  if (!providers.length) return {};
  return {
    xAxis: { type: "category", data: providers, axisLine, axisLabel: { ...axisLabel } },
    yAxis: { type: "value", splitLine, axisLabel: { ...axisLabel }, minInterval: 1 },
    series: [
      {
        name: t("operations.deployments.charts.provider.series"),
        type: "bar",
        data: providers.map((p) => counts.get(p) ?? 0),
        itemStyle: { color: "#0d9488", borderRadius: [3, 3, 0, 0] },
        barMaxWidth: 28,
      },
    ],
  };
});

// ── DEP10004 — By environment (donut) ────────────────────────────────────────
const environmentOption = computed<EChartsOption>(() => {
  const counts = countBy(props.deployments.map((d) => d.environment));
  const entries = [...counts.entries()].map(([env, value], i) => ({
    name: env,
    value,
    itemStyle: { color: ENV_COLORS[i % ENV_COLORS.length] },
  }));
  if (!entries.length) return {};
  return donut(entries, t("operations.deployments.charts.environment.series"));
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
    :title="t('operations.deployments.charts.sectionTitle')"
    icon="carbon:chart-multitype"
    v-model:collapsed="collapsed"
  >
    <div class="grid grid--2" style="align-items: start">
      <TfoChartPanel
        widget-id="DEP10001"
        v-model:chart-type="overTimeType"
        signal="events"
        icon="carbon:chart-bar"
        unit="count"
        :title="t('operations.deployments.charts.overTime.title')"
        :subtitle="t('operations.deployments.charts.overTime.subtitle')"
        :description="t('operations.deployments.charts.overTime.description')"
        :option="overTimeOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="DEP10002"
        :show-type-toggle="false"
        signal="events"
        icon="carbon:meter"
        unit="count"
        :title="t('operations.deployments.charts.status.title')"
        :subtitle="t('operations.deployments.charts.status.subtitle')"
        :description="t('operations.deployments.charts.status.description')"
        :option="statusOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
    <div class="grid grid--2" style="align-items: start; margin-top: 16px">
      <TfoChartPanel
        widget-id="DEP10003"
        v-model:chart-type="providerType"
        signal="events"
        icon="carbon:branch"
        unit="count"
        :title="t('operations.deployments.charts.provider.title')"
        :subtitle="t('operations.deployments.charts.provider.subtitle')"
        :description="t('operations.deployments.charts.provider.description')"
        :option="providerOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="DEP10004"
        :show-type-toggle="false"
        signal="events"
        icon="carbon:deployment-pattern"
        unit="count"
        :title="t('operations.deployments.charts.environment.title')"
        :subtitle="t('operations.deployments.charts.environment.subtitle')"
        :description="t('operations.deployments.charts.environment.description')"
        :option="environmentOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>

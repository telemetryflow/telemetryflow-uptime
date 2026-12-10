<script setup lang="ts">
/**
 * MetricsAnomaliesTable — per-model cost/latency anomaly signal. TfoDataTable
 * with two-line headers + adaptive scroll-x and a severity tag driven by the
 * z-score / isAnomaly flag.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable, TfoModelLabel } from "@/platform";
import { providerFromModel } from "../../aiObsTraceModel";
import type { ModelAnomaly } from "@/api/ai-obs-metrics";

const { t } = useI18n();

const props = defineProps<{
  rows: ModelAnomaly[];
  loading?: boolean;
}>();

const severity = (row: ModelAnomaly): { type: "error" | "warning" | "success"; key: string } => {
  if (row.isAnomaly && Math.abs(row.zScore) >= 3) return { type: "error", key: "critical" };
  if (row.isAnomaly) return { type: "warning", key: "elevated" };
  return { type: "success", key: "normal" };
};

const fmt = (row: ModelAnomaly, v: number) =>
  row.metric === "cost" ? `$${v.toFixed(2)}` : `${Math.round(v)} ms`;

const columns = computed(() => [
  {
    title: t("aiObsMetrics.anomalies.model"),
    subtitle: t("aiObsMetrics.anomalies.modelSub"),
    key: "modelId",
    width: 220,
    ellipsis: { tooltip: true },
    // Global standard: official provider icon + model name as a colorful badge
    // (provider inferred from the model id — anomaly rows carry no provider field).
    render: (row: ModelAnomaly) =>
      h(TfoModelLabel, { model: row.modelId || "—", provider: providerFromModel(row.modelId) }),
  },
  {
    title: t("aiObsMetrics.anomalies.metric"),
    subtitle: t("aiObsMetrics.anomalies.metricSub"),
    key: "metric",
    width: 130,
    align: "center" as const,
    render: (row: ModelAnomaly) =>
      h(NTag, { size: "small", bordered: false }, () =>
        t(`aiObsMetrics.anomalies.metricType.${row.metric}`),
      ),
  },
  {
    title: t("aiObsMetrics.anomalies.current"),
    subtitle: t("aiObsMetrics.anomalies.currentSub"),
    key: "currentMean",
    width: 140,
    align: "center" as const,
    render: (row: ModelAnomaly) => h("span", { class: "mono" }, fmt(row, row.currentMean)),
  },
  {
    title: t("aiObsMetrics.anomalies.prior"),
    subtitle: t("aiObsMetrics.anomalies.priorSub"),
    key: "priorMean",
    width: 140,
    align: "center" as const,
    render: (row: ModelAnomaly) => h("span", { class: "mono" }, fmt(row, row.priorMean)),
  },
  {
    title: t("aiObsMetrics.anomalies.pctChange"),
    subtitle: t("aiObsMetrics.anomalies.pctChangeSub"),
    key: "pctChange",
    width: 140,
    align: "center" as const,
    sorter: (a: ModelAnomaly, b: ModelAnomaly) => a.pctChange - b.pctChange,
    render: (row: ModelAnomaly) =>
      h(
        "span",
        {
          class: "mono",
          style: {
            color: row.pctChange > 0 ? "var(--error-color, #ef4444)" : "var(--success-color, #22c55e)",
          },
        },
        `${row.pctChange > 0 ? "+" : ""}${row.pctChange.toFixed(1)}%`,
      ),
  },
  {
    title: t("aiObsMetrics.anomalies.zScore"),
    subtitle: t("aiObsMetrics.anomalies.zScoreSub"),
    key: "zScore",
    width: 120,
    align: "center" as const,
    sorter: (a: ModelAnomaly, b: ModelAnomaly) => a.zScore - b.zScore,
    render: (row: ModelAnomaly) => h("span", { class: "mono" }, row.zScore.toFixed(2)),
  },
  {
    title: t("aiObsMetrics.anomalies.severity"),
    subtitle: t("aiObsMetrics.anomalies.severitySub"),
    key: "severity",
    width: 140,
    align: "center" as const,
    render: (row: ModelAnomaly) => {
      const s = severity(row);
      return h(NTag, { size: "small", type: s.type, bordered: false }, () =>
        t(`aiObsMetrics.anomalies.level.${s.key}`),
      );
    },
  },
]);

const scrollX = 220 + 130 + 140 + 140 + 140 + 120 + 140;
</script>

<template>
  <TfoDataTable
    :title="t('aiObsMetrics.anomalies.title')"
    :subtitle="t('aiObsMetrics.anomalies.subtitle')"
    icon="carbon:warning-hex"
    show-count
    :count-label="t('aiObsMetrics.anomalies.countLabel')"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: ModelAnomaly) => `${row.modelId}-${row.metric}`"
    :scroll-x="scrollX"
    searchable
    :search-placeholder="t('aiObsMetrics.anomalies.searchPlaceholder')"
    exportable
    export-filename="ai-obs-anomalies"
  />
</template>

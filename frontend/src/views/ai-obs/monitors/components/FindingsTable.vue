<script setup lang="ts">
/**
 * FindingsTable — full findings list. TfoDataTable with two-line headers +
 * adaptive scroll-x, a severity tag, colored pct-change, and a timezone-aware
 * detected-at cell.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable, TfoModelLabel, timeCell } from "@/platform";
import { providerFromModel } from "../../aiObsTraceModel";
import type { AiObsFinding, FindingSeverity } from "@/api/ai-obs-monitors";

const { t } = useI18n();

const props = defineProps<{
  rows: AiObsFinding[];
  loading?: boolean;
}>();

const severityType = (
  s: FindingSeverity,
): "error" | "warning" | "info" =>
  s === "critical" ? "error" : s === "warning" ? "warning" : "info";

const fmt = (row: AiObsFinding, v: number) =>
  row.metric === "cost" ? `$${v.toFixed(4)}` : `${Math.round(v)} ms`;

const columns = computed(() => [
  {
    title: t("aiObsMonitors.table.title"),
    subtitle: t("aiObsMonitors.table.titleSub"),
    key: "title",
    width: 280,
    ellipsis: { tooltip: true },
    render: (row: AiObsFinding) => h("span", { class: "strong" }, row.title),
  },
  {
    title: t("aiObsMonitors.table.severity"),
    subtitle: t("aiObsMonitors.table.severitySub"),
    key: "severity",
    width: 130,
    align: "center" as const,
    render: (row: AiObsFinding) =>
      h(NTag, { size: "small", type: severityType(row.severity), bordered: false }, () =>
        t(`aiObsMonitors.severity.${row.severity}`),
      ),
  },
  {
    title: t("aiObsMonitors.table.model"),
    subtitle: t("aiObsMonitors.table.modelSub"),
    key: "modelId",
    width: 200,
    ellipsis: { tooltip: true },
    // Global standard: official provider icon + model name as a colorful badge
    // (provider inferred from the model id — findings carry no provider field).
    render: (row: AiObsFinding) =>
      h(TfoModelLabel, { model: row.modelId || "—", provider: providerFromModel(row.modelId) }),
  },
  {
    title: t("aiObsMonitors.table.metric"),
    subtitle: t("aiObsMonitors.table.metricSub"),
    key: "metric",
    width: 120,
    align: "center" as const,
    render: (row: AiObsFinding) =>
      h(NTag, { size: "small", bordered: false }, () =>
        t(`aiObsMonitors.metricType.${row.metric}`),
      ),
  },
  {
    title: t("aiObsMonitors.table.current"),
    subtitle: t("aiObsMonitors.table.currentSub"),
    key: "currentMean",
    width: 130,
    align: "center" as const,
    render: (row: AiObsFinding) => h("span", { class: "mono" }, fmt(row, row.currentMean)),
  },
  {
    title: t("aiObsMonitors.table.pctChange"),
    subtitle: t("aiObsMonitors.table.pctChangeSub"),
    key: "pctChange",
    width: 130,
    align: "center" as const,
    sorter: (a: AiObsFinding, b: AiObsFinding) => a.pctChange - b.pctChange,
    render: (row: AiObsFinding) =>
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
    title: t("aiObsMonitors.table.zScore"),
    subtitle: t("aiObsMonitors.table.zScoreSub"),
    key: "zScore",
    width: 110,
    align: "center" as const,
    sorter: (a: AiObsFinding, b: AiObsFinding) => a.zScore - b.zScore,
    render: (row: AiObsFinding) => h("span", { class: "mono" }, row.zScore.toFixed(2)),
  },
  {
    title: t("aiObsMonitors.table.detectedAt"),
    subtitle: t("aiObsMonitors.table.detectedAtSub"),
    key: "detectedAt",
    width: 190,
    render: (row: AiObsFinding) => timeCell(row.detectedAt),
  },
]);

const scrollX = 280 + 130 + 200 + 120 + 130 + 130 + 110 + 190;
</script>

<template>
  <TfoDataTable
    :title="t('aiObsMonitors.table.tableTitle')"
    :subtitle="t('aiObsMonitors.table.tableSubtitle')"
    icon="carbon:warning-hex"
    show-count
    :count-label="t('aiObsMonitors.table.countLabel')"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: AiObsFinding) => row.id"
    :scroll-x="scrollX"
    searchable
    :search-placeholder="t('aiObsMonitors.table.searchPlaceholder')"
    exportable
    export-filename="ai-obs-findings"
  />
</template>

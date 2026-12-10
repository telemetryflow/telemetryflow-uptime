<script setup lang="ts">
/**
 * AiObsTracesTable — LLM traces list (datatable LLM30002).
 * Row action (magnify) → open the trace in the flame graph. Never raw
 * n-data-table; columns carry two-line headers + adaptive scroll-x.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable, TfoModelLabel, timeCell, createActionColumn } from "@/platform";
import { providerFromModel } from "../aiObsTraceModel";
import { formatDuration, formatNumber } from "@/utils/format";
import type { LlmTrace } from "@/api/ai-obs";

const { t } = useI18n();

const props = defineProps<{
  traces: LlmTrace[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  "view-flame": [traceId: string];
  "view-detail": [traceId: string];
}>();

const columns = computed(() => [
  {
    title: t("aiObs.table.time"),
    subtitle: t("aiObs.table.timeSub"),
    key: "startTime",
    width: 190,
    sorter: (a: LlmTrace, b: LlmTrace) => a.startTime - b.startTime,
    render: (row: LlmTrace) => timeCell(row.startTime),
  },
  {
    title: t("aiObs.table.model"),
    subtitle: t("aiObs.table.modelSub"),
    key: "rootModel",
    width: 200,
    ellipsis: { tooltip: true },
    sorter: (a: LlmTrace, b: LlmTrace) => a.rootModel.localeCompare(b.rootModel),
    // Global standard: official provider icon + model name as a colorful badge
    // (provider inferred from the root model — trace rows carry no provider field).
    render: (row: LlmTrace) =>
      h(TfoModelLabel, { model: row.rootModel || "—", provider: providerFromModel(row.rootModel) }),
  },
  {
    title: t("aiObs.table.operation"),
    subtitle: t("aiObs.table.operationSub"),
    key: "rootOperation",
    width: 180,
    ellipsis: { tooltip: true },
    render: (row: LlmTrace) => h("span", { class: "mono" }, row.rootOperation),
  },
  {
    title: t("aiObs.table.spans"),
    subtitle: t("aiObs.table.spansSub"),
    key: "spanCount",
    width: 100,
    align: "center" as const,
    sorter: (a: LlmTrace, b: LlmTrace) => a.spanCount - b.spanCount,
    render: (row: LlmTrace) => h("span", { class: "mono" }, String(row.spanCount)),
  },
  {
    title: t("aiObs.table.duration"),
    subtitle: t("aiObs.table.durationSub"),
    key: "durationMs",
    width: 130,
    align: "center" as const,
    sorter: (a: LlmTrace, b: LlmTrace) => a.durationMs - b.durationMs,
    render: (row: LlmTrace) => h("span", { class: "mono" }, formatDuration(row.durationMs)),
  },
  {
    title: t("aiObs.table.tokens"),
    subtitle: t("aiObs.table.tokensSub"),
    key: "totalTokens",
    width: 120,
    align: "center" as const,
    sorter: (a: LlmTrace, b: LlmTrace) => a.totalTokens - b.totalTokens,
    render: (row: LlmTrace) => h("span", { class: "mono" }, formatNumber(row.totalTokens)),
  },
  {
    title: t("aiObs.table.cost"),
    subtitle: t("aiObs.table.costSub"),
    key: "totalCost",
    width: 110,
    align: "center" as const,
    sorter: (a: LlmTrace, b: LlmTrace) => a.totalCost - b.totalCost,
    render: (row: LlmTrace) => h("span", { class: "mono" }, `$${row.totalCost.toFixed(4)}`),
  },
  {
    title: t("aiObs.table.status"),
    subtitle: t("aiObs.table.statusSub"),
    key: "status",
    width: 120,
    align: "center" as const,
    render: (row: LlmTrace) =>
      h(
        NTag,
        {
          size: "small",
          bordered: false,
          type: row.status === "error" ? "error" : "success",
        },
        () =>
          row.status === "error" ? t("aiObs.status.error") : t("aiObs.status.ok"),
      ),
  },
  createActionColumn<LlmTrace>(
    [
      { key: "detail", icon: "magnify", label: t("aiObs.table.viewDetail") },
      { key: "flame", icon: "chart-stacked", label: t("aiObs.table.viewFlame") },
    ],
    (key: string, row: LlmTrace) => {
      if (key === "detail") emit("view-detail", row.traceId);
      else if (key === "flame") emit("view-flame", row.traceId);
    },
  ),
]);

// 190 + 200 + 180 + 100 + 130 + 120 + 110 + 120 + 110(action: 2 icons)
const scrollX = 190 + 200 + 180 + 100 + 130 + 120 + 110 + 120 + 110;
</script>

<template>
  <TfoDataTable
    :title="t('aiObs.table.title')"
    :subtitle="t('aiObs.table.subtitle')"
    icon="carbon:flow"
    show-count
    :count-label="t('aiObs.table.countLabel')"
    :columns="columns"
    :data="props.traces"
    :loading="props.loading"
    :row-key="(row: LlmTrace) => row.traceId"
    :scroll-x="scrollX"
    searchable
    :search-placeholder="t('aiObs.table.searchPlaceholder')"
    exportable
    export-filename="ai-obs-traces"
  />
</template>

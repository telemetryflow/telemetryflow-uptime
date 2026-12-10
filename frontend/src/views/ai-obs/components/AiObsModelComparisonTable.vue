<script setup lang="ts">
/**
 * AiObsModelComparisonTable — per-span model comparison for one AI-Obs trace.
 * Each row is one span (one model run); for a Playground trace the sibling model
 * spans read as a side-by-side comparison of latency / tokens / cost / status.
 * Row magnify → open the span evidence drawer.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable, TfoModelLabel, createActionColumn } from "@/platform";
import { formatDuration, formatNumber } from "@/utils/format";
import type { ModelComparisonRow } from "../useAiObsTraceDetail";

const { t } = useI18n();
const props = defineProps<{
  rows: ModelComparisonRow[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  "view-span": [spanId: string];
}>();

const columns = computed(() => [
  {
    title: t("aiObs.detail.compare.model"),
    subtitle: t("aiObs.detail.compare.modelSub"),
    key: "model",
    width: 220,
    ellipsis: { tooltip: true },
    sorter: (a: ModelComparisonRow, b: ModelComparisonRow) => a.model.localeCompare(b.model),
    render: (row: ModelComparisonRow) =>
      h(TfoModelLabel, { model: row.model, provider: row.provider }),
  },
  {
    title: t("aiObs.detail.compare.provider"),
    subtitle: t("aiObs.detail.compare.providerSub"),
    key: "provider",
    width: 150,
    ellipsis: { tooltip: true },
    render: (row: ModelComparisonRow) => h("span", { class: "mono" }, row.provider),
  },
  {
    title: t("aiObs.detail.compare.latency"),
    subtitle: t("aiObs.detail.compare.latencySub"),
    key: "latencyMs",
    width: 120,
    align: "right" as const,
    sorter: (a: ModelComparisonRow, b: ModelComparisonRow) => a.latencyMs - b.latencyMs,
    render: (row: ModelComparisonRow) => h("span", { class: "mono" }, formatDuration(row.latencyMs)),
  },
  {
    title: t("aiObs.detail.compare.promptTokens"),
    subtitle: t("aiObs.detail.compare.promptTokensSub"),
    key: "promptTokens",
    width: 120,
    align: "right" as const,
    sorter: (a: ModelComparisonRow, b: ModelComparisonRow) => a.promptTokens - b.promptTokens,
    render: (row: ModelComparisonRow) => h("span", { class: "mono" }, formatNumber(row.promptTokens)),
  },
  {
    title: t("aiObs.detail.compare.completionTokens"),
    subtitle: t("aiObs.detail.compare.completionTokensSub"),
    key: "completionTokens",
    width: 130,
    align: "right" as const,
    sorter: (a: ModelComparisonRow, b: ModelComparisonRow) => a.completionTokens - b.completionTokens,
    render: (row: ModelComparisonRow) => h("span", { class: "mono" }, formatNumber(row.completionTokens)),
  },
  {
    title: t("aiObs.detail.compare.totalTokens"),
    subtitle: t("aiObs.detail.compare.totalTokensSub"),
    key: "totalTokens",
    width: 120,
    align: "right" as const,
    sorter: (a: ModelComparisonRow, b: ModelComparisonRow) => a.totalTokens - b.totalTokens,
    render: (row: ModelComparisonRow) => h("span", { class: "mono" }, formatNumber(row.totalTokens)),
  },
  {
    title: t("aiObs.detail.compare.cost"),
    subtitle: t("aiObs.detail.compare.costSub"),
    key: "cost",
    width: 120,
    align: "right" as const,
    sorter: (a: ModelComparisonRow, b: ModelComparisonRow) => a.cost - b.cost,
    render: (row: ModelComparisonRow) => h("span", { class: "mono" }, `$${row.cost.toFixed(4)}`),
  },
  {
    title: t("aiObs.detail.compare.status"),
    subtitle: t("aiObs.detail.compare.statusSub"),
    key: "status",
    width: 120,
    align: "center" as const,
    render: (row: ModelComparisonRow) =>
      h(
        NTag,
        { size: "small", bordered: false, type: row.status === "error" ? "error" : "success" },
        () => (row.status === "error" ? t("aiObs.status.error") : t("aiObs.status.ok")),
      ),
  },
  createActionColumn<ModelComparisonRow>(
    [{ key: "view", icon: "magnify", label: t("aiObs.detail.compare.viewSpan") }],
    (key: string, row: ModelComparisonRow) => {
      if (key === "view") emit("view-span", row.spanId);
    },
  ),
]);

const scrollX = 220 + 150 + 120 + 120 + 130 + 120 + 120 + 120 + 80;
</script>

<template>
  <TfoDataTable
    :title="t('aiObs.detail.compare.title')"
    :subtitle="t('aiObs.detail.compare.subtitle')"
    icon="carbon:compare"
    show-count
    :count-label="t('aiObs.detail.compare.countLabel')"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: ModelComparisonRow) => row.spanId"
    :scroll-x="scrollX"
    searchable
    :search-placeholder="t('aiObs.detail.compare.searchPlaceholder')"
    exportable
    export-filename="ai-obs-model-comparison"
  />
</template>

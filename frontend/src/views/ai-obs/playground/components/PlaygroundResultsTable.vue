<script setup lang="ts">
/**
 * PlaygroundResultsTable — the comparison as a TfoDataTable (model, provider,
 * latency, tokens, cost, status) with the standard toolbar (count + search +
 * export). Two-line headers + adaptive scroll-x.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { NTag } from "naive-ui";
import { TfoDataTable, TfoModelLabel, createActionColumn } from "@/platform";
import { formatNumber } from "@/utils/format";
import type { PlaygroundModelResult } from "@/api/ai-obs-playground";

const { t } = useI18n();
const router = useRouter();

const props = defineProps<{
  rows: PlaygroundModelResult[];
  loading?: boolean;
  /** Run trace id (dash-stripped runId) — Details opens the APM trace detail. */
  traceId?: string;
}>();

// All model rows of a run share ONE trace (the comparison), so Details on any
// row opens that run's APM-grade Waterfall + Flame detail page.
function openTraceDetail() {
  if (props.traceId) router.push(`/signals/ai-obs/traces/${props.traceId}`);
}

const columns = computed(() => [
  {
    title: t("aiObsPlayground.table.model"),
    subtitle: t("aiObsPlayground.table.modelSub"),
    key: "modelId",
    width: 220,
    ellipsis: { tooltip: true },
    sorter: (a: PlaygroundModelResult, b: PlaygroundModelResult) =>
      a.modelId.localeCompare(b.modelId),
    // Global standard: official provider icon + model name as a colorful badge.
    render: (row: PlaygroundModelResult) =>
      h(TfoModelLabel, { model: row.modelId || "—", provider: row.providerType }),
  },
  {
    title: t("aiObsPlayground.table.provider"),
    subtitle: t("aiObsPlayground.table.providerSub"),
    key: "providerType",
    width: 150,
    ellipsis: { tooltip: true },
    render: (row: PlaygroundModelResult) => h("span", { class: "mono" }, row.providerType || "—"),
  },
  {
    title: t("aiObsPlayground.table.latency"),
    subtitle: t("aiObsPlayground.table.latencySub"),
    key: "latencyMs",
    width: 140,
    align: "center" as const,
    sorter: (a: PlaygroundModelResult, b: PlaygroundModelResult) => a.latencyMs - b.latencyMs,
    render: (row: PlaygroundModelResult) =>
      h("span", { class: "mono" }, `${formatNumber(row.latencyMs)} ms`),
  },
  {
    title: t("aiObsPlayground.table.tokens"),
    subtitle: t("aiObsPlayground.table.tokensSub"),
    key: "totalTokens",
    width: 150,
    align: "center" as const,
    sorter: (a: PlaygroundModelResult, b: PlaygroundModelResult) => a.totalTokens - b.totalTokens,
    render: (row: PlaygroundModelResult) => h("span", { class: "mono" }, formatNumber(row.totalTokens)),
  },
  {
    title: t("aiObsPlayground.table.cost"),
    subtitle: t("aiObsPlayground.table.costSub"),
    key: "costEstimate",
    width: 150,
    align: "center" as const,
    sorter: (a: PlaygroundModelResult, b: PlaygroundModelResult) => a.costEstimate - b.costEstimate,
    render: (row: PlaygroundModelResult) =>
      h("span", { class: "mono" }, `$${row.costEstimate.toFixed(6)}`),
  },
  {
    title: t("aiObsPlayground.table.status"),
    subtitle: t("aiObsPlayground.table.statusSub"),
    key: "status",
    width: 130,
    align: "center" as const,
    render: (row: PlaygroundModelResult) =>
      h(
        NTag,
        {
          size: "small",
          type: row.status === "success" ? "success" : "error",
          bordered: false,
        },
        () =>
          row.status === "success"
            ? t("aiObsPlayground.result.success")
            : t("aiObsPlayground.result.error"),
      ),
  },
  createActionColumn<PlaygroundModelResult>(
    [{ key: "details", icon: "magnify", label: t("common.details") }],
    () => openTraceDetail(),
    { title: t("common.action") },
  ),
]);

const scrollX = 220 + 150 + 140 + 150 + 150 + 130 + 90;
</script>

<template>
  <TfoDataTable
    :title="t('aiObsPlayground.table.title')"
    :subtitle="t('aiObsPlayground.table.subtitle')"
    icon="carbon:table"
    show-count
    :count-label="t('aiObsPlayground.table.countLabel')"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: PlaygroundModelResult) => row.providerId"
    :scroll-x="scrollX"
    searchable
    :search-placeholder="t('aiObsPlayground.table.searchPlaceholder')"
    exportable
    export-filename="ai-obs-playground"
  />
</template>

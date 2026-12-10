<script setup lang="ts">
/**
 * MetricsModelsTable — top models by cost / tokens. TfoDataTable with two-line
 * headers + adaptive scroll-x. Rows are the byCost ranking (cost-descending).
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { TfoDataTable, TfoModelLabel } from "@/platform";
import { formatNumber } from "@/utils/format";
import type { ModelUsage } from "@/api/ai-obs-metrics";

const { t } = useI18n();

const props = defineProps<{
  rows: ModelUsage[];
  loading?: boolean;
}>();

const columns = computed(() => [
  {
    title: t("aiObsMetrics.models.model"),
    subtitle: t("aiObsMetrics.models.modelSub"),
    key: "modelId",
    width: 220,
    ellipsis: { tooltip: true },
    sorter: (a: ModelUsage, b: ModelUsage) => a.modelId.localeCompare(b.modelId),
    // Global standard: official provider icon + model name as a colorful badge.
    render: (row: ModelUsage) =>
      h(TfoModelLabel, { model: row.modelId || "—", provider: row.provider }),
  },
  {
    title: t("aiObsMetrics.models.provider"),
    subtitle: t("aiObsMetrics.models.providerSub"),
    key: "provider",
    width: 150,
    ellipsis: { tooltip: true },
    render: (row: ModelUsage) => h("span", { class: "mono" }, row.provider),
  },
  {
    title: t("aiObsMetrics.models.cost"),
    subtitle: t("aiObsMetrics.models.costSub"),
    key: "costUsd",
    width: 140,
    align: "center" as const,
    sorter: (a: ModelUsage, b: ModelUsage) => a.costUsd - b.costUsd,
    render: (row: ModelUsage) => h("span", { class: "mono" }, `$${row.costUsd.toFixed(2)}`),
  },
  {
    title: t("aiObsMetrics.models.tokens"),
    subtitle: t("aiObsMetrics.models.tokensSub"),
    key: "totalTokens",
    width: 150,
    align: "center" as const,
    sorter: (a: ModelUsage, b: ModelUsage) => a.totalTokens - b.totalTokens,
    render: (row: ModelUsage) => h("span", { class: "mono" }, formatNumber(row.totalTokens)),
  },
  {
    title: t("aiObsMetrics.models.spans"),
    subtitle: t("aiObsMetrics.models.spansSub"),
    key: "spanCount",
    width: 140,
    align: "center" as const,
    sorter: (a: ModelUsage, b: ModelUsage) => a.spanCount - b.spanCount,
    render: (row: ModelUsage) => h("span", { class: "mono" }, formatNumber(row.spanCount)),
  },
]);

const scrollX = 220 + 150 + 140 + 150 + 140;
</script>

<template>
  <TfoDataTable
    :title="t('aiObsMetrics.models.title')"
    :subtitle="t('aiObsMetrics.models.subtitle')"
    icon="carbon:machine-learning-model"
    show-count
    :count-label="t('aiObsMetrics.models.countLabel')"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: ModelUsage) => row.modelId"
    :scroll-x="scrollX"
    searchable
    :search-placeholder="t('aiObsMetrics.models.searchPlaceholder')"
    exportable
    export-filename="ai-obs-models"
  />
</template>

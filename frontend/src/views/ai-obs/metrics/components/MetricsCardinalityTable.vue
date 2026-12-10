<script setup lang="ts">
/**
 * MetricsCardinalityTable — Attribute Cardinality Cost drivers (the
 * AI-Observability ↔ Cardinality integration). Shows each llm_spans dimension's
 * cardinality + cost signal with a costTier severity tag. TfoDataTable with
 * two-line headers + adaptive scroll-x.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable } from "@/platform";
import { formatNumber } from "@/utils/format";
import type { AttributeCardinality, CostTier } from "@/api/ai-obs-metrics";

const { t } = useI18n();

const props = defineProps<{
  rows: AttributeCardinality[];
  loading?: boolean;
}>();

const tierTagType = (tier: CostTier): "error" | "warning" | "success" =>
  tier === "high" ? "error" : tier === "medium" ? "warning" : "success";

const columns = computed(() => [
  {
    title: t("aiObsMetrics.cardinality.attribute"),
    subtitle: t("aiObsMetrics.cardinality.attributeSub"),
    key: "columnName",
    width: 200,
    ellipsis: { tooltip: true },
    sorter: (a: AttributeCardinality, b: AttributeCardinality) =>
      a.columnName.localeCompare(b.columnName),
    render: (row: AttributeCardinality) => h("span", { class: "mono" }, row.columnName),
  },
  {
    title: t("aiObsMetrics.cardinality.costTier"),
    subtitle: t("aiObsMetrics.cardinality.costTierSub"),
    key: "costTier",
    width: 130,
    align: "center" as const,
    render: (row: AttributeCardinality) =>
      h(
        NTag,
        { size: "small", type: tierTagType(row.costTier), bordered: false },
        () => t(`aiObsMetrics.cardinality.tier.${row.costTier}`),
      ),
  },
  {
    title: t("aiObsMetrics.cardinality.tier"),
    subtitle: t("aiObsMetrics.cardinality.tierSub"),
    key: "tier",
    width: 130,
    align: "center" as const,
    render: (row: AttributeCardinality) =>
      h(NTag, { size: "small", bordered: false }, () => row.tier),
  },
  {
    title: t("aiObsMetrics.cardinality.uniq"),
    subtitle: t("aiObsMetrics.cardinality.uniqSub"),
    key: "uniqEstimate",
    width: 150,
    align: "center" as const,
    sorter: (a: AttributeCardinality, b: AttributeCardinality) => a.uniqEstimate - b.uniqEstimate,
    render: (row: AttributeCardinality) =>
      h("span", { class: "mono" }, formatNumber(row.uniqEstimate)),
  },
  {
    title: t("aiObsMetrics.cardinality.scanRows"),
    subtitle: t("aiObsMetrics.cardinality.scanRowsSub"),
    key: "p95ScanRows",
    width: 160,
    align: "center" as const,
    sorter: (a: AttributeCardinality, b: AttributeCardinality) => a.p95ScanRows - b.p95ScanRows,
    render: (row: AttributeCardinality) =>
      h("span", { class: "mono" }, formatNumber(row.p95ScanRows)),
  },
  {
    title: t("aiObsMetrics.cardinality.growth"),
    subtitle: t("aiObsMetrics.cardinality.growthSub"),
    key: "growthPct7d",
    width: 130,
    align: "center" as const,
    sorter: (a: AttributeCardinality, b: AttributeCardinality) => a.growthPct7d - b.growthPct7d,
    render: (row: AttributeCardinality) =>
      h(
        "span",
        { class: "mono", style: { color: row.growthPct7d > 0 ? "var(--error-color, #ef4444)" : "var(--success-color, #22c55e)" } },
        `${row.growthPct7d > 0 ? "+" : ""}${row.growthPct7d.toFixed(1)}%`,
      ),
  },
]);

const scrollX = 200 + 130 + 130 + 150 + 160 + 130;
</script>

<template>
  <TfoDataTable
    :title="t('aiObsMetrics.cardinality.title')"
    :subtitle="t('aiObsMetrics.cardinality.subtitle')"
    icon="carbon:data-vis-4"
    show-count
    :count-label="t('aiObsMetrics.cardinality.countLabel')"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: AttributeCardinality) => row.columnName"
    :scroll-x="scrollX"
    searchable
    :search-placeholder="t('aiObsMetrics.cardinality.searchPlaceholder')"
    exportable
    export-filename="ai-obs-attribute-cardinality"
  />
</template>

<script setup lang="ts">
/**
 * CardinalityProfilesTable — per-column cardinality profiles (datatable CRD30001).
 * Row action (magnify) → open the column detail drawer. Two-line headers,
 * adaptive scroll-x, timeCell for the last-profiled column.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable, timeCell, createActionColumn } from "@/platform";
import { formatNumber } from "@/utils/format";
import type { CardinalityProfile } from "@/api/cardinality";

const { t } = useI18n();

const props = defineProps<{
  profiles: CardinalityProfile[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  "view-detail": [row: CardinalityProfile];
}>();

const TIER_TYPE: Record<string, "success" | "info" | "warning" | "default" | "error"> = {
  T1: "success",
  T2: "info",
  T3: "warning",
  T4: "default",
  T5: "error",
};

const columns = computed(() => [
  {
    title: t("cardinality.table.column"),
    subtitle: t("cardinality.table.columnSub"),
    key: "columnName",
    width: 200,
    ellipsis: { tooltip: true },
    sorter: (a: CardinalityProfile, b: CardinalityProfile) => a.columnName.localeCompare(b.columnName),
    render: (row: CardinalityProfile) => h("span", { class: "mono" }, row.columnName),
  },
  {
    title: t("cardinality.table.tableName"),
    subtitle: t("cardinality.table.tableNameSub"),
    key: "tableName",
    width: 200,
    ellipsis: { tooltip: true },
    sorter: (a: CardinalityProfile, b: CardinalityProfile) => a.tableName.localeCompare(b.tableName),
    render: (row: CardinalityProfile) => h("span", { class: "mono" }, row.tableName),
  },
  {
    title: t("cardinality.table.capability"),
    subtitle: t("cardinality.table.capabilitySub"),
    key: "collectorCapability",
    width: 160,
    render: (row: CardinalityProfile) =>
      h(NTag, { size: "small", type: "info", bordered: false }, () => row.collectorCapability),
  },
  {
    title: t("cardinality.table.tier"),
    subtitle: t("cardinality.table.tierSub"),
    key: "tier",
    width: 120,
    align: "center" as const,
    sorter: (a: CardinalityProfile, b: CardinalityProfile) => a.tier.localeCompare(b.tier),
    render: (row: CardinalityProfile) =>
      h(NTag, { size: "small", bordered: false, type: TIER_TYPE[row.tier] ?? "default" }, () => row.tier),
  },
  {
    title: t("cardinality.table.cardinality"),
    subtitle: t("cardinality.table.cardinalitySub"),
    key: "uniqEstimate",
    width: 140,
    align: "center" as const,
    sorter: (a: CardinalityProfile, b: CardinalityProfile) => a.uniqEstimate - b.uniqEstimate,
    render: (row: CardinalityProfile) => h("span", { class: "mono" }, formatNumber(row.uniqEstimate)),
  },
  {
    title: t("cardinality.table.growth"),
    subtitle: t("cardinality.table.growthSub"),
    key: "growthPct7d",
    width: 120,
    align: "center" as const,
    sorter: (a: CardinalityProfile, b: CardinalityProfile) => a.growthPct7d - b.growthPct7d,
    render: (row: CardinalityProfile) => h("span", { class: "mono" }, `${row.growthPct7d.toFixed(1)}%`),
  },
  {
    title: t("cardinality.table.filterUsage"),
    subtitle: t("cardinality.table.filterUsageSub"),
    key: "filterQueryCount",
    width: 130,
    align: "center" as const,
    sorter: (a: CardinalityProfile, b: CardinalityProfile) => a.filterQueryCount - b.filterQueryCount,
    render: (row: CardinalityProfile) => h("span", { class: "mono" }, formatNumber(row.filterQueryCount)),
  },
  {
    title: t("cardinality.table.lastProfiled"),
    subtitle: t("cardinality.table.lastProfiledSub"),
    key: "lastProfiledAt",
    width: 190,
    render: (row: CardinalityProfile) => timeCell(row.lastProfiledAt),
  },
  createActionColumn<CardinalityProfile>(
    [{ key: "detail", icon: "magnify", label: t("cardinality.table.viewDetail") }],
    (key: string, row: CardinalityProfile) => {
      if (key === "detail") emit("view-detail", row);
    },
  ),
]);

// 200 + 200 + 160 + 120 + 140 + 120 + 130 + 190 + 90(action)
const scrollX = 200 + 200 + 160 + 120 + 140 + 120 + 130 + 190 + 90;
</script>

<template>
  <TfoDataTable
    :title="t('cardinality.table.title')"
    :subtitle="t('cardinality.table.subtitle')"
    icon="carbon:column"
    show-count
    :count-label="t('cardinality.table.countLabel')"
    :columns="columns"
    :data="props.profiles"
    :loading="props.loading"
    :row-key="(row: CardinalityProfile) => `${row.tableName}.${row.columnName}`"
    :scroll-x="scrollX"
    searchable
    :search-placeholder="t('cardinality.table.searchPlaceholder')"
    exportable
    export-filename="cardinality-profiles"
  />
</template>

<script setup lang="ts">
/**
 * CardinalityUsageTable — filter-usage stats (datatable CRD30002).
 * Column statistics only (no SQL text). Two-line headers, adaptive scroll-x.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable, timeCell } from "@/platform";
import { formatNumber } from "@/utils/format";
import type { FilterUsage } from "@/api/cardinality";

const { t } = useI18n();

const props = defineProps<{
  usage: FilterUsage[];
  loading?: boolean;
}>();

const columns = computed(() => [
  {
    title: t("cardinality.table.column"),
    subtitle: t("cardinality.table.columnSub"),
    key: "columnName",
    width: 200,
    ellipsis: { tooltip: true },
    sorter: (a: FilterUsage, b: FilterUsage) => a.columnName.localeCompare(b.columnName),
    render: (row: FilterUsage) => h("span", { class: "mono" }, row.columnName),
  },
  {
    title: t("cardinality.table.tableName"),
    subtitle: t("cardinality.table.tableNameSub"),
    key: "tableName",
    width: 200,
    ellipsis: { tooltip: true },
    sorter: (a: FilterUsage, b: FilterUsage) => a.tableName.localeCompare(b.tableName),
    render: (row: FilterUsage) => h("span", { class: "mono" }, row.tableName),
  },
  {
    title: t("cardinality.table.capability"),
    subtitle: t("cardinality.table.capabilitySub"),
    key: "collectorCapability",
    width: 160,
    render: (row: FilterUsage) =>
      h(NTag, { size: "small", type: "info", bordered: false }, () => row.collectorCapability),
  },
  {
    title: t("cardinality.usage.filterQueries"),
    subtitle: t("cardinality.usage.filterQueriesSub"),
    key: "filterQueryCount",
    width: 140,
    align: "center" as const,
    sorter: (a: FilterUsage, b: FilterUsage) => a.filterQueryCount - b.filterQueryCount,
    render: (row: FilterUsage) => h("span", { class: "mono" }, formatNumber(row.filterQueryCount)),
  },
  {
    title: t("cardinality.usage.selectivity"),
    subtitle: t("cardinality.usage.selectivitySub"),
    key: "avgSelectivityEst",
    width: 150,
    align: "center" as const,
    sorter: (a: FilterUsage, b: FilterUsage) => a.avgSelectivityEst - b.avgSelectivityEst,
    render: (row: FilterUsage) => h("span", { class: "mono" }, row.avgSelectivityEst.toFixed(3)),
  },
  {
    title: t("cardinality.usage.p95ScanRows"),
    subtitle: t("cardinality.usage.p95ScanRowsSub"),
    key: "p95ScanRows",
    width: 150,
    align: "center" as const,
    sorter: (a: FilterUsage, b: FilterUsage) => a.p95ScanRows - b.p95ScanRows,
    render: (row: FilterUsage) => h("span", { class: "mono" }, formatNumber(row.p95ScanRows)),
  },
  {
    title: t("cardinality.usage.interval"),
    subtitle: t("cardinality.usage.intervalSub"),
    key: "intervalStart",
    width: 190,
    render: (row: FilterUsage) => timeCell(row.intervalStart),
  },
]);

// 200 + 200 + 160 + 140 + 150 + 150 + 190
const scrollX = 200 + 200 + 160 + 140 + 150 + 150 + 190;
</script>

<template>
  <TfoDataTable
    :title="t('cardinality.usage.title')"
    :subtitle="t('cardinality.usage.subtitle')"
    icon="carbon:search"
    show-count
    :count-label="t('cardinality.usage.countLabel')"
    :columns="columns"
    :data="props.usage"
    :loading="props.loading"
    :row-key="(row: FilterUsage) => `${row.tableName}.${row.columnName}`"
    :scroll-x="scrollX"
    searchable
    :search-placeholder="t('cardinality.usage.searchPlaceholder')"
    exportable
    export-filename="cardinality-usage"
  />
</template>

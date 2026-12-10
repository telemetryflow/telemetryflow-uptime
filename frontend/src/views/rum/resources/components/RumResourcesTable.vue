<script setup lang="ts">
/**
 * RumResourcesTable — resource timing rows (RUM30006). TfoDataTable with two-line
 * headers, adaptive scroll-x, search/export and remote pagination. Rows are the
 * real /resources response. Presentational only.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable, timeCell } from "@/platform";
import { formatNumber } from "@/utils/format";
import type { RumResourceRow } from "@/api/rum";

const { t } = useI18n();

const props = defineProps<{
  rows: RumResourceRow[];
  loading?: boolean;
  total?: number;
  page?: number;
  pageSize?: number;
  remote?: boolean;
}>();

const emit = defineEmits<{ "update:page": [page: number] }>();

const columns = computed(() => [
  {
    title: t("rum.resources.table.method"),
    subtitle: t("rum.resources.table.methodSub"),
    key: "method",
    width: 100,
    align: "center" as const,
    render: (row: RumResourceRow) =>
      h(NTag, { size: "small", type: row.method === "GET" ? "info" : "warning", bordered: false }, () => row.method),
  },
  {
    title: t("rum.resources.table.host"),
    subtitle: t("rum.resources.table.hostSub"),
    key: "urlHost",
    width: 220,
    ellipsis: { tooltip: true },
    render: (row: RumResourceRow) => h("span", { class: "mono" }, row.urlHost),
  },
  {
    title: t("rum.resources.table.path"),
    subtitle: t("rum.resources.table.pathSub"),
    key: "urlPath",
    width: 320,
    ellipsis: { tooltip: true },
    render: (row: RumResourceRow) => h("span", { class: "mono" }, row.urlPath),
  },
  {
    title: t("rum.resources.table.status"),
    subtitle: t("rum.resources.table.statusSub"),
    key: "statusCode",
    width: 110,
    align: "center" as const,
    render: (row: RumResourceRow) =>
      h(
        NTag,
        { size: "small", type: row.statusCode >= 400 ? "error" : "success", bordered: false },
        () => String(row.statusCode || "—"),
      ),
  },
  {
    title: t("rum.resources.table.duration"),
    subtitle: t("rum.resources.table.durationSub"),
    key: "durationMs",
    width: 130,
    align: "center" as const,
    render: (row: RumResourceRow) => h("span", { class: "mono" }, `${formatNumber(row.durationMs)} ms`),
  },
  {
    title: t("rum.resources.table.time"),
    subtitle: t("rum.resources.table.timeSub"),
    key: "timestamp",
    width: 190,
    render: (row: RumResourceRow) => timeCell(row.timestamp),
  },
]);

const scrollX = 100 + 220 + 320 + 110 + 130 + 190;
</script>

<template>
  <TfoDataTable
    :title="t('rum.resources.table.title')"
    :subtitle="t('rum.resources.table.subtitle')"
    icon="carbon:data-table"
    show-count
    :count-label="t('rum.resources.table.countLabel')"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: RumResourceRow) => row.resourceId"
    :scroll-x="scrollX"
    :remote="props.remote"
    :item-count="props.total"
    :page="props.page"
    :page-size="props.pageSize"
    searchable
    :search-placeholder="t('rum.resources.table.searchPlaceholder')"
    exportable
    export-filename="rum-resources"
    @update:page="(p: number) => emit('update:page', p)"
  />
</template>

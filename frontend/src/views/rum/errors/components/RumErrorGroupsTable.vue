<script setup lang="ts">
/**
 * RumErrorGroupsTable — JS error groups (RUM30005). TfoDataTable with two-line
 * headers, adaptive scroll-x, search/export and remote pagination. Rows are the
 * real /errors response (fingerprinted error groups). Presentational only.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable, timeCell } from "@/platform";
import { formatNumber } from "@/utils/format";
import type { RumErrorGroupRow } from "@/api/rum";

const { t } = useI18n();

const props = defineProps<{
  rows: RumErrorGroupRow[];
  loading?: boolean;
  total?: number;
  page?: number;
  pageSize?: number;
  remote?: boolean;
}>();

const emit = defineEmits<{ "update:page": [page: number] }>();

const columns = computed(() => [
  {
    title: t("rum.errors.table.type"),
    subtitle: t("rum.errors.table.typeSub"),
    key: "type",
    width: 160,
    render: (row: RumErrorGroupRow) =>
      h(NTag, { size: "small", type: "error", bordered: false }, () => row.type),
  },
  {
    title: t("rum.errors.table.message"),
    subtitle: t("rum.errors.table.messageSub"),
    key: "message",
    width: 360,
    ellipsis: { tooltip: true },
    render: (row: RumErrorGroupRow) => h("span", { class: "mono" }, row.message),
  },
  {
    title: t("rum.errors.table.release"),
    subtitle: t("rum.errors.table.releaseSub"),
    key: "release",
    width: 140,
    render: (row: RumErrorGroupRow) =>
      h(NTag, { size: "small", bordered: false }, () => row.release || "—"),
  },
  {
    title: t("rum.errors.table.count"),
    subtitle: t("rum.errors.table.countSub"),
    key: "count",
    width: 120,
    align: "center" as const,
    render: (row: RumErrorGroupRow) => h("span", { class: "mono" }, formatNumber(row.count)),
  },
  {
    title: t("rum.errors.table.affected"),
    subtitle: t("rum.errors.table.affectedSub"),
    key: "affectedSessions",
    width: 140,
    align: "center" as const,
    render: (row: RumErrorGroupRow) =>
      h("span", { class: "mono" }, formatNumber(row.affectedSessions)),
  },
  {
    title: t("rum.errors.table.firstSeen"),
    subtitle: t("rum.errors.table.firstSeenSub"),
    key: "firstSeen",
    width: 190,
    render: (row: RumErrorGroupRow) => timeCell(row.firstSeen),
  },
  {
    title: t("rum.errors.table.lastSeen"),
    subtitle: t("rum.errors.table.lastSeenSub"),
    key: "lastSeen",
    width: 190,
    render: (row: RumErrorGroupRow) => timeCell(row.lastSeen),
  },
]);

const scrollX = 160 + 360 + 140 + 120 + 140 + 190 + 190;
</script>

<template>
  <TfoDataTable
    :title="t('rum.errors.table.title')"
    :subtitle="t('rum.errors.table.subtitle')"
    icon="carbon:warning-alt"
    show-count
    :count-label="t('rum.errors.table.countLabel')"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: RumErrorGroupRow) => row.fingerprint"
    :scroll-x="scrollX"
    :remote="props.remote"
    :item-count="props.total"
    :page="props.page"
    :page-size="props.pageSize"
    searchable
    :search-placeholder="t('rum.errors.table.searchPlaceholder')"
    exportable
    export-filename="rum-error-groups"
    @update:page="(p: number) => emit('update:page', p)"
  />
</template>

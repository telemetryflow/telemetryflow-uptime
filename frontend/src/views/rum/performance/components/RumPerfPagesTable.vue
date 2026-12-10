<script setup lang="ts">
/**
 * RumPerfPagesTable — by-page performance (RUM30004). TfoDataTable with two-line
 * headers, adaptive scroll-x, search/export and remote pagination. Rows are the
 * real /views response (per-view Core Web Vitals). Presentational only.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable, timeCell } from "@/platform";
import { formatNumber } from "@/utils/format";
import type { RumViewRow } from "@/api/rum";

const { t } = useI18n();

const props = defineProps<{
  rows: RumViewRow[];
  loading?: boolean;
  total?: number;
  page?: number;
  pageSize?: number;
  remote?: boolean;
}>();

const emit = defineEmits<{ "update:page": [page: number] }>();

function msTag(value: number, warnAt: number, badAt: number) {
  const type = value > badAt ? "error" : value > warnAt ? "warning" : "success";
  return h(NTag, { size: "small", type, bordered: false }, () => `${formatNumber(value)} ms`);
}

const columns = computed(() => [
  {
    title: t("rum.perf.pages.path"),
    subtitle: t("rum.perf.pages.pathSub"),
    key: "urlPath",
    width: 300,
    ellipsis: { tooltip: true },
    render: (row: RumViewRow) => h("span", { class: "mono" }, row.urlPath),
  },
  {
    title: t("rum.perf.pages.lcp"),
    subtitle: t("rum.perf.pages.lcpSub"),
    key: "lcpMs",
    width: 130,
    align: "center" as const,
    render: (row: RumViewRow) => msTag(row.lcpMs, 2500, 4000),
  },
  {
    title: t("rum.perf.pages.inp"),
    subtitle: t("rum.perf.pages.inpSub"),
    key: "inpMs",
    width: 130,
    align: "center" as const,
    render: (row: RumViewRow) => msTag(row.inpMs, 200, 500),
  },
  {
    title: t("rum.perf.pages.cls"),
    subtitle: t("rum.perf.pages.clsSub"),
    key: "cls",
    width: 110,
    align: "center" as const,
    render: (row: RumViewRow) => h("span", { class: "mono" }, row.cls.toFixed(3)),
  },
  {
    title: t("rum.perf.pages.fcp"),
    subtitle: t("rum.perf.pages.fcpSub"),
    key: "fcpMs",
    width: 130,
    align: "center" as const,
    render: (row: RumViewRow) => msTag(row.fcpMs, 1800, 3000),
  },
  {
    title: t("rum.perf.pages.ttfb"),
    subtitle: t("rum.perf.pages.ttfbSub"),
    key: "ttfbMs",
    width: 130,
    align: "center" as const,
    render: (row: RumViewRow) => msTag(row.ttfbMs, 800, 1800),
  },
  {
    title: t("rum.perf.pages.load"),
    subtitle: t("rum.perf.pages.loadSub"),
    key: "loadMs",
    width: 130,
    align: "center" as const,
    render: (row: RumViewRow) => h("span", { class: "mono" }, `${formatNumber(row.loadMs)} ms`),
  },
  {
    title: t("rum.perf.pages.time"),
    subtitle: t("rum.perf.pages.timeSub"),
    key: "timestamp",
    width: 190,
    render: (row: RumViewRow) => timeCell(row.timestamp),
  },
]);

const scrollX = 300 + 130 + 130 + 110 + 130 + 130 + 130 + 190;
</script>

<template>
  <TfoDataTable
    :title="t('rum.perf.pages.title')"
    :subtitle="t('rum.perf.pages.subtitle')"
    icon="carbon:catalog"
    show-count
    :count-label="t('rum.perf.pages.countLabel')"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: RumViewRow) => row.viewId"
    :scroll-x="scrollX"
    :remote="props.remote"
    :item-count="props.total"
    :page="props.page"
    :page-size="props.pageSize"
    searchable
    :search-placeholder="t('rum.perf.pages.searchPlaceholder')"
    exportable
    export-filename="rum-page-performance"
    @update:page="(p: number) => emit('update:page', p)"
  />
</template>

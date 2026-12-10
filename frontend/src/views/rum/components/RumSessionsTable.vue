<script setup lang="ts">
/**
 * RumSessionsTable — sessions list (RUM30001). TfoDataTable with two-line
 * headers, adaptive scroll-x, search/export, remote pagination and a right-pinned
 * action column (magnify → open session detail). Presentational: rows + paging
 * state come from the composable; page changes and view clicks are emitted up.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable, createActionColumn, timeCell } from "@/platform";
import { formatDuration, formatNumber } from "@/utils/format";
import type { RumSessionRow } from "@/api/rum";

const { t } = useI18n();

const props = defineProps<{
  rows: RumSessionRow[];
  loading?: boolean;
  total?: number;
  page?: number;
  pageSize?: number;
  remote?: boolean;
}>();

const emit = defineEmits<{
  view: [row: RumSessionRow];
  "update:page": [page: number];
}>();

const columns = computed(() => [
  {
    title: t("rum.sessions.sessionId"),
    subtitle: t("rum.sessions.sessionIdSub"),
    key: "sessionId",
    width: 220,
    ellipsis: { tooltip: true },
    render: (row: RumSessionRow) =>
      h(NTag, { size: "small", type: "info", bordered: false }, () => row.sessionId),
  },
  {
    title: t("rum.sessions.user"),
    subtitle: t("rum.sessions.userSub"),
    key: "userRef",
    width: 140,
    ellipsis: { tooltip: true },
    render: (row: RumSessionRow) => h("span", { class: "mono" }, row.userRef),
  },
  {
    title: t("rum.sessions.country"),
    subtitle: t("rum.sessions.countrySub"),
    key: "country",
    width: 110,
    align: "center" as const,
  },
  {
    title: t("rum.sessions.device"),
    subtitle: t("rum.sessions.deviceSub"),
    key: "deviceType",
    width: 130,
    render: (row: RumSessionRow) =>
      h(NTag, { size: "small", bordered: false }, () => row.deviceType),
  },
  {
    title: t("rum.sessions.browser"),
    subtitle: t("rum.sessions.browserSub"),
    key: "browser",
    width: 140,
    render: (row: RumSessionRow) => h("span", {}, `${row.browser} · ${row.os}`),
  },
  {
    title: t("rum.sessions.views"),
    subtitle: t("rum.sessions.viewsSub"),
    key: "viewCount",
    width: 110,
    align: "center" as const,
    render: (row: RumSessionRow) => h("span", { class: "mono" }, formatNumber(row.viewCount)),
  },
  {
    title: t("rum.sessions.errors"),
    subtitle: t("rum.sessions.errorsSub"),
    key: "errorCount",
    width: 110,
    align: "center" as const,
    render: (row: RumSessionRow) =>
      h(
        NTag,
        { size: "small", type: row.errorCount > 0 ? "error" : "default", bordered: false },
        () => formatNumber(row.errorCount),
      ),
  },
  {
    title: t("rum.sessions.duration"),
    subtitle: t("rum.sessions.durationSub"),
    key: "durationMs",
    width: 130,
    align: "center" as const,
    render: (row: RumSessionRow) => h("span", { class: "mono" }, formatDuration(row.durationMs)),
  },
  {
    title: t("rum.sessions.startedAt"),
    subtitle: t("rum.sessions.startedAtSub"),
    key: "startedAt",
    width: 190,
    render: (row: RumSessionRow) => timeCell(row.startedAt),
  },
  createActionColumn<RumSessionRow>(
    [{ key: "view", icon: "carbon:magnify", label: t("rum.sessions.viewAction") }],
    (_key, row) => emit("view", row),
  ),
]);

const scrollX = 220 + 140 + 110 + 130 + 140 + 110 + 110 + 130 + 190 + 100;
</script>

<template>
  <TfoDataTable
    :title="t('rum.sessions.title')"
    :subtitle="t('rum.sessions.subtitle')"
    icon="carbon:user-multiple"
    show-count
    :count-label="t('rum.sessions.countLabel')"
    :columns="columns"
    :data="props.rows"
    :loading="props.loading"
    :row-key="(row: RumSessionRow) => row.sessionId"
    :scroll-x="scrollX"
    :remote="props.remote"
    :item-count="props.total"
    :page="props.page"
    :page-size="props.pageSize"
    searchable
    :search-placeholder="t('rum.sessions.searchPlaceholder')"
    exportable
    export-filename="rum-sessions"
    @update:page="(p: number) => emit('update:page', p)"
  />
</template>

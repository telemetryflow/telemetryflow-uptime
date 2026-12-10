<script setup lang="ts">
/**
 * ErrorIssuesSection — the Issues List datatable. Short id, title + culprit,
 * level/state/substatus badges, events, affected users, a 24h sparkline, and
 * last-seen. Row click opens the Issue Detail. Grouped in one TfoSectionCard.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import {
  TfoSectionCard,
  TfoDataTable,
  TfoBadge,
  TfoTableHeaderCell,
  TfoVolumeBars,
  createActionColumn,
  timeCell,
} from "@/platform";
import { getExportFilename } from "@/utils/export";
import { useAppStore } from "@/store/app";
import type { ErrorIssue, IssueLevel, IssueState } from "@/api/error-tracking";

defineProps<{
  issues: ErrorIssue[];
  loading: boolean;
}>();

const emit = defineEmits<{ "row-click": [issue: ErrorIssue] }>();

const { t } = useI18n();
const appStore = useAppStore();

const LEVEL_VARIANT: Record<IssueLevel, "error" | "warning" | "info" | "default"> = {
  fatal: "error",
  error: "error",
  warning: "warning",
  info: "info",
  debug: "default",
};
const STATE_VARIANT: Record<IssueState, "error" | "warning" | "success" | "info" | "default"> = {
  unresolved: "error",
  regressed: "warning",
  resolved: "success",
  ignored: "default",
  archived: "default",
};

// 24h trend as a mini BAR chart (TfoVolumeBars) — matches the Logs Patterns
// volume cell. Bars are colored red when the trend is rising (worsening) and
// green when falling; the rich tooltip shows a time header + value.
function trendBars(points: number[]) {
  if (!points.length) return h("span", { style: { color: "#94a3b8" } }, "—");
  const last = points[points.length - 1];
  const rising = points.length > 1 && last >= points[points.length - 2];
  const color = rising ? "#ef4444" : "#22c55e";
  const { start, end } = appStore.globalTimeRange;
  const n = points.length;
  const timestamps =
    n > 1
      ? points.map((_, i) => start + ((end - start) * i) / (n - 1))
      : [start];
  return h(TfoVolumeBars, {
    data: points,
    color,
    richTooltip: true,
    valueLabel: t("monitoring.errorTracking.col.trend"),
    timestamps,
    width: 80,
    height: 28,
  });
}

const columns = computed<DataTableColumns<ErrorIssue>>(() => [
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.col.shortId"), caption: t("monitoring.errorTracking.colSub.shortId") }),
    key: "shortId",
    width: 160,
    render: (row) => h("span", { style: { fontFamily: "Inter, monospace", fontWeight: 600 } }, row.shortId),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.col.issue"), caption: t("monitoring.errorTracking.colSub.issue") }),
    key: "title",
    minWidth: 320,
    render: (row) => {
      const linked = row.externalLinks.some((l) => l.source === "sentry");
      return h("div", { style: { display: "flex", flexDirection: "column", gap: "2px" } }, [
        h("div", { style: { display: "flex", alignItems: "center", gap: "6px" } }, [
          h("span", { style: { fontWeight: 600 }, class: "ellipsis" }, row.title),
          linked
            ? h(TfoBadge, { variant: "info" }, { default: () => t("monitoring.errorTracking.linkedSentry") })
            : null,
        ]),
        h("span", { style: { fontSize: "11px", color: "#94a3b8" } }, row.culprit || "—"),
      ]);
    },
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.col.level"), caption: t("monitoring.errorTracking.colSub.level") }),
    key: "level",
    width: 100,
    render: (row) => h(TfoBadge, { variant: LEVEL_VARIANT[row.level] }, { default: () => t(`monitoring.errorTracking.level.${row.level}`) }),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.col.state"), caption: t("monitoring.errorTracking.colSub.state") }),
    key: "state",
    width: 120,
    render: (row) => h(TfoBadge, { variant: STATE_VARIANT[row.state] }, { default: () => t(`monitoring.errorTracking.state.${row.state}`) }),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.col.events"), caption: t("monitoring.errorTracking.colSub.events") }),
    key: "events",
    width: 100,
    align: "right",
    sorter: (a, b) => a.events - b.events,
    render: (row) => h("span", { style: { fontVariantNumeric: "tabular-nums" } }, row.events.toLocaleString()),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.col.users"), caption: t("monitoring.errorTracking.colSub.users") }),
    key: "users",
    width: 100,
    align: "right",
    sorter: (a, b) => a.users - b.users,
    render: (row) => h("span", { style: { fontVariantNumeric: "tabular-nums" } }, row.users.toLocaleString()),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.col.trend"), caption: t("monitoring.errorTracking.colSub.trend") }),
    key: "trend24h",
    width: 110,
    render: (row) => trendBars(row.trend24h),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.col.lastSeen"), caption: t("monitoring.errorTracking.colSub.lastSeen") }),
    key: "lastSeen",
    width: 180,
    sorter: (a, b) => (a.lastSeen || "").localeCompare(b.lastSeen || ""),
    render: (row) => timeCell(row.lastSeen),
  },
  createActionColumn<ErrorIssue>(
    [{ key: "view", icon: "magnify", label: t("monitoring.errorTracking.action.viewIssue") }],
    (_key, row) => emit("row-click", row),
  ),
]);

const rowKey = (row: ErrorIssue) => row.id;
const scrollX = 1280;
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.errorTracking.listTitle')"
    icon="carbon:warning-alt"
  >
    <TfoDataTable
      :title="t('monitoring.errorTracking.tableTitle')"
      :subtitle="t('monitoring.errorTracking.tableSubtitle')"
      icon="carbon:warning-alt"
      show-count
      :count-label="t('monitoring.errorTracking.countLabel')"
      searchable
      :search-placeholder="t('monitoring.errorTracking.searchPlaceholder')"
      exportable
      :export-filename="getExportFilename('error-issues')"
      :columns="columns"
      :data="issues"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="scrollX"
      size="small"
    />
  </TfoSectionCard>
</template>

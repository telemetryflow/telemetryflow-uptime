<script setup lang="ts">
/**
 * ReleasesSection — presentational Releases ledger datatable. Version, project,
 * commit, deploy time, new/regressed issue counts, error-rate delta vs the prior
 * release, and source-map (symbolication) readiness. Reused by the Releases page
 * and the Issue Detail "Releases" tab. Grouped in one TfoSectionCard.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import {
  TfoSectionCard,
  TfoDataTable,
  TfoBadge,
  TfoTableHeaderCell,
  createActionColumn,
  timeCell,
} from "@/platform";
import { getExportFilename } from "@/utils/export";
import type { ErrorRelease, SymbolicationStatus } from "@/api/error-tracking";

const props = withDefaults(
  defineProps<{
    releases: ErrorRelease[];
    loading: boolean;
    title?: string;
  }>(),
  { title: "" },
);

const emit = defineEmits<{ "open-release": [release: ErrorRelease] }>();

const { t } = useI18n();

const sectionTitle = computed(
  () => props.title || t("monitoring.errorTracking.release.sectionTitle"),
);

const SYMB_VARIANT: Record<SymbolicationStatus, "success" | "warning" | "default"> = {
  ready: "success",
  partial: "warning",
  none: "default",
};

function deltaCell(delta: number | null) {
  if (delta === null) return h("span", { style: { color: "#94a3b8" } }, "—");
  const pct = Math.round(delta * 100);
  const sign = pct > 0 ? "+" : "";
  const color = pct > 0 ? "#ef4444" : pct < 0 ? "#22c55e" : "#94a3b8";
  return h(
    "span",
    { style: { color, fontVariantNumeric: "tabular-nums", fontWeight: 600 } },
    `${sign}${pct}%`,
  );
}

const columns = computed<DataTableColumns<ErrorRelease>>(() => [
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.release.col.version"), caption: t("monitoring.errorTracking.release.colSub.version") }),
    key: "version",
    width: 180,
    render: (row) => h("span", { style: { fontFamily: "Inter, monospace", fontWeight: 600 } }, row.version),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.release.col.project"), caption: t("monitoring.errorTracking.release.colSub.project") }),
    key: "project",
    minWidth: 200,
    render: (row) =>
      h("div", { style: { display: "flex", flexDirection: "column", gap: "2px" } }, [
        h("span", { style: { fontWeight: 600 } }, row.project.service || "—"),
        h("span", { style: { fontSize: "11px", color: "#94a3b8" } }, row.project.environment || "—"),
      ]),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.release.col.commit"), caption: t("monitoring.errorTracking.release.colSub.commit") }),
    key: "commitSha",
    width: 140,
    render: (row) =>
      row.commitSha
        ? h("span", { style: { fontFamily: "Inter, monospace", fontSize: "11px" } }, row.commitSha.slice(0, 12))
        : h("span", { style: { color: "#94a3b8" } }, "—"),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.release.col.deployed"), caption: t("monitoring.errorTracking.release.colSub.deployed") }),
    key: "deployedAt",
    width: 180,
    sorter: (a, b) => (a.deployedAt || "").localeCompare(b.deployedAt || ""),
    render: (row) => timeCell(row.deployedAt),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.release.col.newIssues"), caption: t("monitoring.errorTracking.release.colSub.newIssues") }),
    key: "newIssues",
    width: 110,
    align: "right",
    sorter: (a, b) => a.newIssues - b.newIssues,
    render: (row) => h("span", { style: { fontVariantNumeric: "tabular-nums" } }, row.newIssues.toLocaleString()),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.release.col.regressed"), caption: t("monitoring.errorTracking.release.colSub.regressed") }),
    key: "regressed",
    width: 110,
    align: "right",
    sorter: (a, b) => a.regressed - b.regressed,
    render: (row) => h("span", { style: { fontVariantNumeric: "tabular-nums" } }, row.regressed.toLocaleString()),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.release.col.delta"), caption: t("monitoring.errorTracking.release.colSub.delta") }),
    key: "errorRateDelta",
    width: 120,
    align: "right",
    sorter: (a, b) => (a.errorRateDelta ?? 0) - (b.errorRateDelta ?? 0),
    render: (row) => deltaCell(row.errorRateDelta),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.errorTracking.release.col.sourceMaps"), caption: t("monitoring.errorTracking.release.colSub.sourceMaps") }),
    key: "symbolication",
    width: 150,
    render: (row) =>
      h(TfoBadge, { variant: SYMB_VARIANT[row.symbolication] }, { default: () => t(`monitoring.errorTracking.release.symb.${row.symbolication}`) }),
  },
  createActionColumn<ErrorRelease>(
    [{ key: "open", icon: "magnify", label: t("monitoring.errorTracking.release.action.openRelease") }],
    (_key, row) => emit("open-release", row),
  ),
]);

const rowKey = (row: ErrorRelease) => `${row.project.service}@${row.version}`;
const scrollX = 1280;
</script>

<template>
  <TfoSectionCard
    :title="sectionTitle"
    icon="carbon:tag"
  >
    <TfoDataTable
      :title="t('monitoring.errorTracking.release.tableTitle')"
      :subtitle="t('monitoring.errorTracking.release.tableSubtitle')"
      icon="carbon:tag"
      show-count
      :count-label="t('monitoring.errorTracking.release.countLabel')"
      searchable
      :search-placeholder="t('monitoring.errorTracking.release.searchPlaceholder')"
      exportable
      :export-filename="getExportFilename('error-releases')"
      :columns="columns"
      :data="releases"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="scrollX"
      size="small"
    />
  </TfoSectionCard>
</template>

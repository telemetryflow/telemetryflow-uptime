<script setup lang="ts">
// RcasListSection — the RCA Reports datatable with a right detail panel.
// Columns: generated time + status badge + analysis type + incident (with
// severity color) + model + error. Row click opens the RCA detail panel.
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumn } from "naive-ui";
import {
  TfoDataTable,
  TfoBadge,
  TfoModelLabel,
  timeCell,
} from "@/platform";
import { providerFromModel } from "@/utils/modelProvider";
import { useLayoutStore } from "@/platform/stores/layout";
import type { RcaRow } from "../useRcasData";

const props = defineProps<{
  rows: RcaRow[];
  loading?: boolean;
}>();

const emit = defineEmits<{ select: [row: RcaRow] }>();

const { t } = useI18n();
const layoutStore = useLayoutStore();

function statusVariant(status: string): "success" | "error" | "warning" | "default" {
  if (status === "completed") return "success";
  if (status === "failed") return "error";
  if (status === "generating") return "warning";
  return "default";
}

const SEVERITY_COLOR: Record<string, string> = {
  critical: "#ef4444",
  warning: "#f59e0b",
  info: "#3b82f6",
};

const columns = computed<DataTableColumn<RcaRow>[]>(() => [
  {
    title: t("operations.rcas.table.time.title"),
    subtitle: t("operations.rcas.table.time.subtitle"),
    key: "generatedAt",
    width: 220,
    render: (row) => timeCell(row.generatedAt ?? row.createdAt),
  },
  {
    title: t("operations.rcas.table.status.title"),
    subtitle: t("operations.rcas.table.status.subtitle"),
    key: "status",
    width: 140,
    render: (row) =>
      h(
        TfoBadge,
        { variant: statusVariant(row.status) },
        { default: () => t(`operations.rcas.status.${row.status}`) },
      ),
  },
  {
    title: t("operations.rcas.table.type.title"),
    subtitle: t("operations.rcas.table.type.subtitle"),
    key: "analysisType",
    width: 120,
    render: (row) =>
      h(
        TfoBadge,
        { variant: row.analysisType === "auto" ? "info" : "default" },
        { default: () => t(`operations.rcas.type.${row.analysisType}`) },
      ),
  },
  {
    title: t("operations.rcas.table.incident.title"),
    subtitle: t("operations.rcas.table.incident.subtitle"),
    key: "incidentTitle",
    minWidth: 240,
    render: (row) =>
      h("div", { style: "display:flex;flex-direction:column;gap:2px" }, [
        h(
          "span",
          {
            style: {
              fontWeight: 600,
              fontSize: "13px",
              color: SEVERITY_COLOR[row.incidentSeverity ?? "info"] ?? undefined,
            },
          },
          row.incidentTitle ?? row.incidentId,
        ),
        h(
          "span",
          { style: "font-size:11px;opacity:0.6" },
          `${t("operations.rcas.table.incidentState")}: ${row.incidentStatus ?? "—"}`,
        ),
      ]),
  },
  {
    title: t("operations.rcas.table.model.title"),
    subtitle: t("operations.rcas.table.model.subtitle"),
    key: "model",
    width: 180,
    // Global standard: official provider icon + model name as a colorful badge
    // (provider inferred from the model id — RCA rows carry no provider field).
    render: (row) =>
      row.model
        ? h(TfoModelLabel, { model: row.model, provider: providerFromModel(row.model) })
        : "—",
  },
  {
    title: t("operations.rcas.table.error.title"),
    subtitle: t("operations.rcas.table.error.subtitle"),
    key: "error",
    minWidth: 200,
    ellipsis: { tooltip: true },
    render: (row) =>
      row.error
        ? h("span", { style: "color:#ef4444;font-size:12px" }, row.error)
        : "—",
  },
]);

function onRowClick(row: RcaRow) {
  emit("select", row);
  layoutStore.toggleDetailPanel(true);
}

</script>

<template>
  <TfoDataTable
    :title="t('operations.rcas.table.title')"
    :subtitle="t('operations.rcas.table.subtitle')"
    icon="carbon:ai-status"
    :columns="columns"
    :data="rows"
    :loading="loading"
    :row-key="(row: RcaRow) => row.id"
    show-count
    :count-label="t('operations.rcas.table.countLabel')"
    searchable
    :search-placeholder="t('operations.rcas.filter.searchPlaceholder')"
    exportable
    export-filename="rca-analyses"
    :scroll-x="1100"
    clickable
    empty-icon="carbon:ai-status"
    :empty-title="t('operations.rcas.table.emptyTitle')"
    :empty-description="t('operations.rcas.table.emptyDescription')"
    @row-click="onRowClick"
  >

  </TfoDataTable>
</template>

<script setup lang="ts">
// IncidentsListSection — the incidents datatable. Severity dot + two-line
// incident name/description + status badge + observed value + started (timeCell)
// + duration + right-pinned Action column (view / acknowledge / resolve).
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumn } from "naive-ui";
import { TfoDataTable, TfoBadge, createActionColumn, timeCell } from "@/platform";
import type { RowAction } from "@/platform/components/tables/createActionColumn";
import type { Alert } from "@/types";
import { severityCell } from "@/utils/severity";
import { formatIncidentDuration, incidentSource } from "../useIncidentsData";

const props = defineProps<{ incidents: Alert[] }>();

const emit = defineEmits<{
  "row-click": [incident: Alert];
  acknowledge: [id: string];
  resolve: [id: string];
}>();

const { t } = useI18n();

function statusVariant(status: Alert["status"]) {
  return status === "firing" ? "error" : status === "resolved" ? "success" : "warning";
}
function statusLabel(status: Alert["status"]) {
  if (status === "pending") return t("operations.incidents.status.acknowledged");
  if (status === "resolved") return t("operations.incidents.status.resolved");
  return t("operations.incidents.status.firing");
}

const columns = computed<DataTableColumn<Alert>[]>(() => [
  {
    title: t("operations.incidents.table.severity.title"),
    subtitle: t("operations.incidents.table.severity.subtitle"),
    key: "severity",
    width: 130,
    render: (row) => severityCell(row.severity),
  },
  {
    title: t("operations.incidents.table.incident.title"),
    subtitle: t("operations.incidents.table.incident.subtitle"),
    key: "ruleName",
    minWidth: 300,
    render: (row) =>
      h("div", { style: { display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 } }, [
        h("span", { style: { fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.ruleName),
        h("span", { style: { fontSize: "12px", opacity: 0.6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.annotations?.summary || incidentSource(row)),
      ]),
  },
  {
    title: t("operations.incidents.table.status.title"),
    subtitle: t("operations.incidents.table.status.subtitle"),
    key: "status",
    width: 140,
    render: (row) => h(TfoBadge, { variant: statusVariant(row.status) }, { default: () => statusLabel(row.status) }),
  },
  {
    title: t("operations.incidents.table.value.title"),
    subtitle: t("operations.incidents.table.value.subtitle"),
    key: "value",
    width: 120,
    render: (row) => h("span", { style: { fontFamily: "var(--font-mono, monospace)", fontSize: "13px" } }, row.value.toFixed(2)),
  },
  {
    title: t("operations.incidents.table.started.title"),
    subtitle: t("operations.incidents.table.started.subtitle"),
    key: "startsAt",
    width: 200,
    render: (row) => timeCell(row.startsAt),
  },
  {
    title: t("operations.incidents.table.duration.title"),
    subtitle: t("operations.incidents.table.duration.subtitle"),
    key: "duration",
    width: 120,
    render: (row) => h("span", { style: { fontSize: "13px" } }, formatIncidentDuration(row)),
  },
  createActionColumn<Alert>(
    [
      { key: "view", icon: "magnify", label: t("operations.incidents.actions.view") },
      { key: "acknowledge", icon: "user-avatar", label: t("operations.incidents.actions.acknowledge") },
      { key: "resolve", icon: "checkmark-outline", label: t("operations.incidents.actions.resolve"), danger: true },
    ],
    (key, row) => {
      if (key === "view") emit("row-click", row);
      else if (key === "acknowledge") emit("acknowledge", row.id);
      else if (key === "resolve") emit("resolve", row.id);
    },
    { title: t("operations.incidents.table.action") },
  ),
]);

const scrollX = computed(() => 130 + 300 + 140 + 120 + 200 + 120 + 80);
</script>

<template>
  <TfoDataTable
    :title="t('operations.incidents.list.title')"
    :subtitle="t('operations.incidents.list.subtitle')"
    icon="warning-alt"
    :columns="columns"
    :data="props.incidents"
    :row-key="(row) => row.id"
    show-count
    :count-label="t('operations.incidents.list.countLabel')"
    searchable
    :search-placeholder="t('operations.incidents.filter.searchPlaceholder')"
    exportable
    export-filename="incidents"
    clickable
    :scroll-x="scrollX"
    empty-icon="warning-alt"
    :empty-title="t('operations.incidents.list.emptyTitle')"
    :empty-description="t('operations.incidents.list.emptyDescription')"
    @row-click="(row: Alert) => emit('row-click', row)"
  />
</template>

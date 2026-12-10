<script setup lang="ts">
// EventsListSection — the alert lifecycle activity feed datatable. Time
// (timeCell) + type badge + severity badge + alert (title/subtitle) + actor +
// message. Read-only feed: searchable + exportable + count.
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumn } from "naive-ui";
import { TfoDataTable, TfoBadge, timeCell } from "@/platform";
import { severityCell } from "@/utils/severity";
import type { AlertEvent, EventType } from "../useEventsData";

const props = defineProps<{ events: AlertEvent[] }>();

const { t } = useI18n();

function typeVariant(type: EventType) {
  if (type === "triggered") return "error";
  if (type === "resolved") return "success";
  if (type === "silenced") return "default";
  return "warning";
}
function typeLabel(type: EventType) {
  return t(`operations.events.type.${type}`);
}

const columns = computed<DataTableColumn<AlertEvent>[]>(() => [
  {
    title: t("operations.events.table.time.title"),
    subtitle: t("operations.events.table.time.subtitle"),
    key: "time",
    width: 200,
    render: (row) => timeCell(row.time),
  },
  {
    title: t("operations.events.table.type.title"),
    subtitle: t("operations.events.table.type.subtitle"),
    key: "type",
    width: 150,
    render: (row) => h(TfoBadge, { variant: typeVariant(row.type) }, { default: () => typeLabel(row.type) }),
  },
  {
    title: t("operations.events.table.severity.title"),
    subtitle: t("operations.events.table.severity.subtitle"),
    key: "severity",
    width: 140,
    render: (row) => severityCell(row.severity),
  },
  {
    title: t("operations.events.table.alert.title"),
    subtitle: t("operations.events.table.alert.subtitle"),
    key: "alertName",
    minWidth: 280,
    render: (row) =>
      h("div", { style: { display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 } }, [
        h("span", { style: { fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.alertName),
        h("span", { style: { fontSize: "12px", opacity: 0.6 } }, row.alertId),
      ]),
  },
  {
    title: t("operations.events.table.actor.title"),
    subtitle: t("operations.events.table.actor.subtitle"),
    key: "actor",
    width: 200,
    render: (row) => h("span", { style: { fontSize: "13px" } }, row.actor),
  },
  {
    title: t("operations.events.table.message.title"),
    subtitle: t("operations.events.table.message.subtitle"),
    key: "message",
    minWidth: 320,
    render: (row) => h("span", { style: { fontSize: "13px", opacity: 0.85 } }, row.message),
  },
]);

const scrollX = computed(() => 200 + 150 + 140 + 280 + 200 + 320);
</script>

<template>
  <TfoDataTable
    :title="t('operations.events.list.title')"
    :subtitle="t('operations.events.list.subtitle')"
    icon="list"
    :columns="columns"
    :data="props.events"
    :row-key="(row) => row.id"
    show-count
    :count-label="t('operations.events.list.countLabel')"
    searchable
    :search-placeholder="t('operations.events.filter.searchPlaceholder')"
    exportable
    export-filename="alert-events"
    :scroll-x="scrollX"
    empty-icon="list"
    :empty-title="t('operations.events.list.emptyTitle')"
    :empty-description="t('operations.events.list.emptyDescription')"
  />
</template>

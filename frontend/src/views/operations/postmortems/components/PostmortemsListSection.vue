<script setup lang="ts">
// PostmortemsListSection — the postmortems datatable. Two-line title +
// incident subtitle + status badge (draft=default, in_review=warning,
// published=success) + impact (ellipsis) + action items count + created
// (timeCell) + right-pinned Action column (view / edit / delete).
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumn } from "naive-ui";
import { TfoDataTable, TfoBadge, createActionColumn, timeCell } from "@/platform";
import type { Postmortem } from "@/api/alerting";

const props = defineProps<{
  postmortems: Postmortem[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  "row-click": [postmortem: Postmortem];
  edit: [postmortem: Postmortem];
  delete: [postmortem: Postmortem];
}>();

const { t } = useI18n();

function statusVariant(status: Postmortem["status"]) {
  return status === "published" ? "success" : status === "in_review" ? "warning" : "default";
}
function statusLabel(status: Postmortem["status"]) {
  if (status === "in_review") return t("operations.postmortems.status.inReview");
  if (status === "published") return t("operations.postmortems.status.published");
  return t("operations.postmortems.status.draft");
}

const columns = computed<DataTableColumn<Postmortem>[]>(() => [
  {
    title: t("operations.postmortems.table.title.title"),
    subtitle: t("operations.postmortems.table.title.subtitle"),
    key: "title",
    minWidth: 320,
    render: (row) =>
      h("div", { style: { display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 } }, [
        h("span", { style: { fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.title),
        h("span", { style: { fontSize: "12px", opacity: 0.6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.incidentTitle || row.incidentId),
      ]),
  },
  {
    title: t("operations.postmortems.table.status.title"),
    subtitle: t("operations.postmortems.table.status.subtitle"),
    key: "status",
    width: 140,
    render: (row) => h(TfoBadge, { variant: statusVariant(row.status) }, { default: () => statusLabel(row.status) }),
  },
  {
    title: t("operations.postmortems.table.impact.title"),
    subtitle: t("operations.postmortems.table.impact.subtitle"),
    key: "impact",
    minWidth: 240,
    ellipsis: { tooltip: true },
    render: (row) => h("span", { style: { fontSize: "13px" } }, row.impact || "—"),
  },
  {
    title: t("operations.postmortems.table.actionItems.title"),
    subtitle: t("operations.postmortems.table.actionItems.subtitle"),
    key: "actionItems",
    width: 130,
    render: (row) =>
      h("span", { style: { fontSize: "13px" } }, `${row.actionItems.filter((a) => a.status === "done").length}/${row.actionItems.length}`),
  },
  {
    title: t("operations.postmortems.table.created.title"),
    subtitle: t("operations.postmortems.table.created.subtitle"),
    key: "createdAt",
    width: 200,
    render: (row) => timeCell(row.createdAt),
  },
  createActionColumn<Postmortem>(
    [
      { key: "view", icon: "magnify", label: t("operations.postmortems.actions.view") },
      { key: "edit", icon: "edit", label: t("operations.postmortems.actions.edit") },
      { key: "delete", icon: "trash-can", label: t("operations.postmortems.actions.delete"), danger: true },
    ],
    (key, row) => {
      if (key === "view") emit("row-click", row);
      else if (key === "edit") emit("edit", row);
      else if (key === "delete") emit("delete", row);
    },
    { title: t("operations.postmortems.table.action") },
  ),
]);

const scrollX = computed(() => 320 + 140 + 240 + 130 + 200 + 80);
</script>

<template>
  <TfoDataTable
    :title="t('operations.postmortems.list.title')"
    :subtitle="t('operations.postmortems.list.subtitle')"
    icon="document"
    :columns="columns"
    :data="props.postmortems"
    :row-key="(row: Postmortem) => row.id"
    :loading="props.loading"
    show-count
    :count-label="t('operations.postmortems.list.countLabel')"
    searchable
    :search-placeholder="t('operations.postmortems.list.searchPlaceholder')"
    exportable
    export-filename="postmortems"
    clickable
    :scroll-x="scrollX"
    empty-icon="document"
    :empty-title="t('operations.postmortems.list.emptyTitle')"
    :empty-description="t('operations.postmortems.list.emptyDescription')"
    @row-click="(row: Postmortem) => emit('row-click', row)"
  />
</template>

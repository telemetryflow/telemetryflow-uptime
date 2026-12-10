<script setup lang="ts">
// FlaresListSection — the flares datatable. Status badge + two-line
// hostname/filename + incident-link badge + size + sha256 (mono) + received
// (timeCell) + right-pinned Action column (view / download).
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumn } from "naive-ui";
import { TfoDataTable, TfoBadge, createActionColumn, timeCell } from "@/platform";
import type { PublicFlare } from "@/api/flares";
import { isFlareLinked } from "@/api/flares";
import { formatFlareSize, flareStatusVariant } from "../useFlaresData";

const props = defineProps<{ flares: PublicFlare[] }>();

const emit = defineEmits<{
  "row-click": [flare: PublicFlare];
  download: [id: string];
}>();

const { t } = useI18n();

function statusLabel(status: PublicFlare["status"]) {
  if (status === "scanned") return t("operations.flares.status.scanned");
  if (status === "quarantined") return t("operations.flares.status.quarantined");
  return t("operations.flares.status.received");
}

const columns = computed<DataTableColumn<PublicFlare>[]>(() => [
  {
    title: t("operations.flares.table.status.title"),
    subtitle: t("operations.flares.table.status.subtitle"),
    key: "status",
    width: 140,
    render: (row) => h(TfoBadge, { variant: flareStatusVariant(row.status) }, { default: () => statusLabel(row.status) }),
  },
  {
    title: t("operations.flares.table.host.title"),
    subtitle: t("operations.flares.table.host.subtitle"),
    key: "hostname",
    minWidth: 300,
    render: (row) =>
      h("div", { style: { display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 } }, [
        h("span", { style: { fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.hostname),
        h("span", { style: { fontSize: "12px", opacity: 0.6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.filename),
      ]),
  },
  {
    title: t("operations.flares.table.incident.title"),
    subtitle: t("operations.flares.table.incident.subtitle"),
    key: "incidentRef",
    width: 160,
    render: (row) =>
      isFlareLinked(row)
        ? h(TfoBadge, { variant: "info" }, { default: () => row.incidentRef || t("operations.flares.linked") })
        : h("span", { style: { opacity: 0.5 } }, t("operations.flares.unlinked")),
  },
  {
    title: t("operations.flares.table.size.title"),
    subtitle: t("operations.flares.table.size.subtitle"),
    key: "sizeBytes",
    width: 120,
    render: (row) => h("span", { style: { fontFamily: "var(--font-mono, monospace)", fontSize: "13px" } }, formatFlareSize(row.sizeBytes)),
  },
  {
    title: t("operations.flares.table.sha.title"),
    subtitle: t("operations.flares.table.sha.subtitle"),
    key: "sha256",
    width: 180,
    render: (row) =>
      h(
        "span",
        { style: { fontFamily: "var(--font-mono, monospace)", fontSize: "12px", opacity: 0.8 }, title: row.sha256 },
        `${row.sha256.slice(0, 16)}…`,
      ),
  },
  {
    title: t("operations.flares.table.received.title"),
    subtitle: t("operations.flares.table.received.subtitle"),
    key: "createdAt",
    width: 200,
    render: (row) => timeCell(row.createdAt),
  },
  createActionColumn<PublicFlare>(
    [
      { key: "view", icon: "magnify", label: t("operations.flares.actions.view") },
      { key: "download", icon: "download", label: t("operations.flares.actions.download") },
    ],
    (key, row) => {
      if (key === "view") emit("row-click", row);
      else if (key === "download") emit("download", row.id);
    },
    { title: t("operations.flares.table.action") },
  ),
]);

const scrollX = computed(() => 140 + 300 + 160 + 120 + 180 + 200 + 80);
</script>

<template>
  <TfoDataTable
    :title="t('operations.flares.list.title')"
    :subtitle="t('operations.flares.list.subtitle')"
    icon="data-vis-1"
    :columns="columns"
    :data="props.flares"
    :row-key="(row) => row.id"
    show-count
    :count-label="t('operations.flares.list.countLabel')"
    searchable
    :search-placeholder="t('operations.flares.filter.searchPlaceholder')"
    exportable
    export-filename="flares"
    clickable
    :scroll-x="scrollX"
    empty-icon="data-vis-1"
    :empty-title="t('operations.flares.list.emptyTitle')"
    :empty-description="t('operations.flares.list.emptyDescription')"
    @row-click="(row: PublicFlare) => emit('row-click', row)"
  />
</template>

<script setup lang="ts">
// TrafficDropsSection — Dropped/denied flows (source, dest, reason, count).
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoBadge } from "@/platform";
import type { TrafficDrop } from "@/api/kubernetes-traffic";

defineProps<{ data: TrafficDrop[]; loading: boolean }>();

const { t } = useI18n();

const reasonVariant = (r: string): "error" | "warning" | "default" => {
  const s = r.toLowerCase();
  if (s.includes("policy") || s.includes("denied")) return "error";
  if (s.includes("timeout") || s.includes("reset")) return "warning";
  return "default";
};

const columns = computed<DataTableColumns<TrafficDrop>>(() => [
  {
    title: t("monitoring.kubernetes.traffic.colSource"),
    subtitle: t("monitoring.kubernetes.traffic.colSourceSub"),
    key: "sourceWorkload",
    minWidth: 200,
    render: (row) => h("span", { class: "cell-name cell-wrap" }, row.sourceWorkload),
  },
  {
    title: t("monitoring.kubernetes.traffic.colDest"),
    subtitle: t("monitoring.kubernetes.traffic.colDestSub"),
    key: "destWorkload",
    minWidth: 200,
    render: (row) => h("span", { class: "cell-wrap" }, row.destWorkload),
  },
  {
    title: t("monitoring.kubernetes.traffic.colDropReason"),
    subtitle: t("monitoring.kubernetes.traffic.colDropReasonSub"),
    key: "reason",
    minWidth: 260,
    render: (row) => h(TfoBadge, { variant: reasonVariant(row.reason) }, () => row.reason),
  },
  {
    title: t("monitoring.kubernetes.traffic.colCount"),
    subtitle: t("monitoring.kubernetes.traffic.colDropCountSub"),
    key: "count",
    width: 120,
    align: "right",
    sorter: (a, b) => a.count - b.count,
    defaultSortOrder: "descend",
  },
]);
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.kubernetes.traffic.dropsTitle')"
    icon="close-outline"
    :columns="columns"
    :data="data"
    :loading="loading"
    :scroll-x="780"
    searchable
    :search-placeholder="t('monitoring.kubernetes.traffic.dropsSearch')"
    exportable
    export-filename="kubernetes-traffic-drops"
    show-count
    :count-label="t('common.items')"
  />
</template>

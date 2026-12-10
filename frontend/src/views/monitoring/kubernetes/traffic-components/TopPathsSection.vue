<script setup lang="ts">
// TopPathsSection — Top HTTP paths (method, path, count, avg latency, error %).
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoBadge } from "@/platform";
import { formatCompactNumber } from "@/utils/format";
import type { TrafficPath } from "@/api/kubernetes-traffic";

defineProps<{ data: TrafficPath[]; loading: boolean }>();

const { t } = useI18n();

const methodVariant = (
  m: string,
): "info" | "success" | "warning" | "error" | "default" => {
  switch (m.toUpperCase()) {
    case "GET":
      return "info";
    case "POST":
      return "success";
    case "PUT":
    case "PATCH":
      return "warning";
    case "DELETE":
      return "error";
    default:
      return "default";
  }
};

const columns = computed<DataTableColumns<TrafficPath>>(() => [
  {
    title: t("monitoring.kubernetes.traffic.colMethod"),
    subtitle: t("monitoring.kubernetes.traffic.colMethodSub"),
    key: "httpMethod",
    width: 110,
    render: (row) =>
      h(TfoBadge, { variant: methodVariant(row.httpMethod) }, () => row.httpMethod),
  },
  {
    title: t("monitoring.kubernetes.traffic.colPath"),
    subtitle: t("monitoring.kubernetes.traffic.colPathSub"),
    key: "httpPath",
    minWidth: 300,
    render: (row) => h("span", { class: "cell-name cell-wrap font-mono" }, row.httpPath),
  },
  {
    title: t("monitoring.kubernetes.traffic.colCount"),
    subtitle: t("monitoring.kubernetes.traffic.colCountSub"),
    key: "count",
    width: 130,
    align: "right",
    sorter: (a, b) => a.count - b.count,
    defaultSortOrder: "descend",
    render: (row) => formatCompactNumber(row.count),
  },
  {
    title: t("monitoring.kubernetes.traffic.colLatency"),
    subtitle: t("monitoring.kubernetes.traffic.colLatencySub"),
    key: "avgLatencyMs",
    width: 120,
    align: "right",
    sorter: (a, b) => a.avgLatencyMs - b.avgLatencyMs,
    render: (row) => `${row.avgLatencyMs.toFixed(1)} ms`,
  },
  {
    title: t("monitoring.kubernetes.traffic.colErrorPct"),
    subtitle: t("monitoring.kubernetes.traffic.colErrorPctSub"),
    key: "errorPct",
    width: 110,
    align: "right",
    sorter: (a, b) => a.errorPct - b.errorPct,
    render: (row) => `${row.errorPct.toFixed(1)}%`,
  },
]);
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.kubernetes.traffic.pathsTitle')"
    icon="api"
    :columns="columns"
    :data="data"
    :loading="loading"
    :scroll-x="770"
    searchable
    :search-placeholder="t('monitoring.kubernetes.traffic.pathsSearch')"
    exportable
    export-filename="kubernetes-traffic-paths"
    show-count
    :count-label="t('common.items')"
  />
</template>

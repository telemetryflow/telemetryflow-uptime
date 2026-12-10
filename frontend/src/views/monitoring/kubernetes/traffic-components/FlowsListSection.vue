<script setup lang="ts">
// FlowsListSection — Service-pair flows (src -> dst) with protocol / L7 badge,
// request rate, error rate, bytes sent/recv and avg latency.
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoBadge } from "@/platform";
import { formatBytes } from "@/utils/format";
import type { TrafficFlow } from "@/api/kubernetes-traffic";

defineProps<{ data: TrafficFlow[]; loading: boolean }>();

const { t } = useI18n();

const l7Variant = (p: string): "info" | "success" | "warning" | "default" => {
  const s = p.toLowerCase();
  if (s === "http" || s === "grpc") return "info";
  if (s === "dns" || s === "resp" || s === "postgres") return "success";
  if (s === "kafka") return "warning";
  return "default";
};

const columns = computed<DataTableColumns<TrafficFlow>>(() => [
  {
    title: t("monitoring.kubernetes.traffic.colSource"),
    subtitle: t("monitoring.kubernetes.traffic.colSourceSub"),
    key: "srcWorkload",
    minWidth: 200,
    render: (row) =>
      h("span", { class: "cell-name cell-wrap" }, `${row.srcNamespace}/${row.srcWorkload}`),
  },
  {
    title: t("monitoring.kubernetes.traffic.colDest"),
    subtitle: t("monitoring.kubernetes.traffic.colDestSub"),
    key: "dstWorkload",
    minWidth: 200,
    render: (row) =>
      h("span", { class: "cell-wrap" }, `${row.dstNamespace}/${row.dstWorkload}`),
  },
  {
    title: t("monitoring.kubernetes.traffic.colProtocol"),
    subtitle: t("monitoring.kubernetes.traffic.colProtocolSub"),
    key: "l7Protocol",
    width: 150,
    render: (row) =>
      h("div", { class: "flex items-center gap-1" }, [
        h(TfoBadge, { variant: l7Variant(row.l7Protocol) }, () => row.l7Protocol),
        h("span", { class: "text-xs opacity-60" }, row.protocol),
      ]),
  },
  {
    title: t("monitoring.kubernetes.traffic.colRequestRate"),
    subtitle: t("monitoring.kubernetes.traffic.colRequestRateSub"),
    key: "requestRate",
    width: 130,
    align: "right",
    sorter: (a, b) => a.requestRate - b.requestRate,
    render: (row) => `${row.requestRate.toFixed(1)} req/s`,
  },
  {
    title: t("monitoring.kubernetes.traffic.colErrorRate"),
    subtitle: t("monitoring.kubernetes.traffic.colErrorRateSub"),
    key: "errorRate",
    width: 110,
    align: "right",
    sorter: (a, b) => a.errorRate - b.errorRate,
    render: (row) => `${row.errorRate.toFixed(1)}%`,
  },
  {
    title: t("monitoring.kubernetes.traffic.colBytesSent"),
    subtitle: t("monitoring.kubernetes.traffic.colBytesSentSub"),
    key: "bytesSent",
    width: 120,
    align: "right",
    sorter: (a, b) => a.bytesSent - b.bytesSent,
    render: (row) => formatBytes(row.bytesSent),
  },
  {
    title: t("monitoring.kubernetes.traffic.colBytesRecv"),
    subtitle: t("monitoring.kubernetes.traffic.colBytesRecvSub"),
    key: "bytesRecv",
    width: 120,
    align: "right",
    sorter: (a, b) => a.bytesRecv - b.bytesRecv,
    render: (row) => formatBytes(row.bytesRecv),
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
]);
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.kubernetes.traffic.flowsTitle')"
    icon="flow"
    :columns="columns"
    :data="data"
    :loading="loading"
    :scroll-x="1300"
    searchable
    :search-placeholder="t('monitoring.kubernetes.traffic.flowsSearch')"
    exportable
    export-filename="kubernetes-traffic-flows"
    show-count
    :count-label="t('common.items')"
  />
</template>

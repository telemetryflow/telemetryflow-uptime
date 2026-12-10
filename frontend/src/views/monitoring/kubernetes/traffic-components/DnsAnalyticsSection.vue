<script setup lang="ts">
// DnsAnalyticsSection — DNS query analytics (query, rcode, count, avg TTL, NX).
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoBadge } from "@/platform";
import { formatCompactNumber } from "@/utils/format";
import type { TrafficDns } from "@/api/kubernetes-traffic";

defineProps<{ data: TrafficDns[]; loading: boolean }>();

const { t } = useI18n();

const rcodeVariant = (r: string): "success" | "warning" | "error" | "default" => {
  switch (r.toUpperCase()) {
    case "NOERROR":
      return "success";
    case "NXDOMAIN":
      return "warning";
    case "SERVFAIL":
      return "error";
    default:
      return "default";
  }
};

const columns = computed<DataTableColumns<TrafficDns>>(() => [
  {
    title: t("monitoring.kubernetes.traffic.colDnsQuery"),
    subtitle: t("monitoring.kubernetes.traffic.colDnsQuerySub"),
    key: "query",
    minWidth: 320,
    render: (row) => h("span", { class: "cell-name cell-wrap font-mono" }, row.query),
  },
  {
    title: t("monitoring.kubernetes.traffic.colRcode"),
    subtitle: t("monitoring.kubernetes.traffic.colRcodeSub"),
    key: "rcode",
    width: 130,
    render: (row) => h(TfoBadge, { variant: rcodeVariant(row.rcode) }, () => row.rcode),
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
    title: t("monitoring.kubernetes.traffic.colAvgTtl"),
    subtitle: t("monitoring.kubernetes.traffic.colAvgTtlSub"),
    key: "avgTtl",
    width: 110,
    align: "right",
    sorter: (a, b) => a.avgTtl - b.avgTtl,
    render: (row) => `${row.avgTtl}s`,
  },
  {
    title: t("monitoring.kubernetes.traffic.colNxCount"),
    subtitle: t("monitoring.kubernetes.traffic.colNxCountSub"),
    key: "nxCount",
    width: 120,
    align: "right",
    sorter: (a, b) => a.nxCount - b.nxCount,
  },
]);
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.kubernetes.traffic.dnsTitle')"
    icon="dns-services"
    :columns="columns"
    :data="data"
    :loading="loading"
    :scroll-x="810"
    searchable
    :search-placeholder="t('monitoring.kubernetes.traffic.dnsSearch')"
    exportable
    export-filename="kubernetes-traffic-dns"
    show-count
    :count-label="t('common.items')"
  />
</template>

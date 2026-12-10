<script setup lang="ts">
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoBadge, createActionColumn } from "@/platform";
import type { GatewayTableData } from "../useGatewaysData";

const props = defineProps<{
  data: GatewayTableData[];
  loading: boolean;
}>();
void props;

const emit = defineEmits<{ view: [row: GatewayTableData] }>();

const { t } = useI18n();

function statusVariant(status: string): "success" | "warning" | "error" | "default" {
  if (status === "Programmed") return "success";
  if (status === "Pending") return "warning";
  if (status === "Invalid" || status === "Failed") return "error";
  return "default";
}

const columns = computed<DataTableColumns<GatewayTableData>>(() => [
  {
    title: t("monitoring.kubernetes.shared.colName"),
    subtitle: t("monitoring.kubernetes.gateways.colClassSub"),
    key: "name",
    sorter: "default",
    defaultSortOrder: "ascend",
    minWidth: 220,
    render: (row) =>
      h("div", { class: "cell-wrap" }, [
        h("span", { class: "cell-name" }, row.name),
        h("div", { class: "cell-namespace" }, row.gatewayClass),
      ]),
  },
  {
    title: t("monitoring.kubernetes.shared.colNamespace"),
    subtitle: t("monitoring.kubernetes.shared.colNamespaceSub"),
    key: "namespace",
    width: 160,
    render: (row) => h("span", { class: "cell-wrap" }, row.namespace),
  },
  {
    title: t("monitoring.kubernetes.gateways.colListeners"),
    subtitle: t("monitoring.kubernetes.gateways.colListenersSub"),
    key: "listeners",
    width: 280,
    render: (row) => h("span", { class: "cell-wrap" }, row.listeners),
  },
  {
    title: t("monitoring.kubernetes.gateways.colAddresses"),
    subtitle: t("monitoring.kubernetes.gateways.colAddressesSub"),
    key: "addresses",
    width: 220,
    render: (row) => h("span", { class: "cell-wrap" }, row.addresses),
  },
  {
    title: t("monitoring.kubernetes.gateways.colAttached"),
    subtitle: t("monitoring.kubernetes.gateways.colAttachedSub"),
    key: "attachedRoutes",
    width: 130,
    align: "right",
    sorter: (a, b) => a.attachedRoutes - b.attachedRoutes,
  },
  {
    title: t("monitoring.kubernetes.shared.colStatus"),
    subtitle: t("monitoring.kubernetes.gateways.colStatusSub"),
    key: "status",
    width: 140,
    render: (row) =>
      h(TfoBadge, { variant: statusVariant(row.status) }, () => row.status),
  },
  {
    title: t("monitoring.kubernetes.shared.colAge"),
    subtitle: t("monitoring.kubernetes.shared.colAgeSub"),
    key: "age",
    width: 110,
    align: "right",
  },
  createActionColumn<GatewayTableData>(
    [{ key: "view", icon: "carbon:magnify", label: t("monitoring.kubernetes.shared.viewDetails") }],
    (key, row) => {
      if (key === "view") emit("view", row);
    },
  ),
]);
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.kubernetes.gateways.listTitle')"
    icon="gateway"
    :columns="columns"
    :data="data"
    :loading="loading"
    :scroll-x="1360"
    searchable
    :search-placeholder="t('monitoring.kubernetes.gateways.searchPlaceholder')"
    exportable
    export-filename="kubernetes-gateways"
    show-count
    :count-label="t('common.items')"
  />
</template>

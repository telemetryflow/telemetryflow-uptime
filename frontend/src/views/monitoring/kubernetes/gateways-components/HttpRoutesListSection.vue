<script setup lang="ts">
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { createActionColumn } from "@/platform";
import type { HttpRouteTableData } from "../useGatewaysData";

defineProps<{
  data: HttpRouteTableData[];
  loading: boolean;
}>();

const emit = defineEmits<{ view: [row: HttpRouteTableData] }>();

const { t } = useI18n();

const columns = computed<DataTableColumns<HttpRouteTableData>>(() => [
  {
    title: t("monitoring.kubernetes.shared.colName"),
    subtitle: t("monitoring.kubernetes.httproutes.colNameSub"),
    key: "name",
    sorter: "default",
    defaultSortOrder: "ascend",
    minWidth: 200,
    render: (row) => h("span", { class: "cell-name cell-wrap" }, row.name),
  },
  {
    title: t("monitoring.kubernetes.shared.colNamespace"),
    subtitle: t("monitoring.kubernetes.shared.colNamespaceSub"),
    key: "namespace",
    width: 150,
    render: (row) => h("span", { class: "cell-wrap" }, row.namespace),
  },
  {
    title: t("monitoring.kubernetes.httproutes.colParents"),
    subtitle: t("monitoring.kubernetes.httproutes.colParentsSub"),
    key: "parents",
    width: 220,
    render: (row) => h("span", { class: "cell-wrap" }, row.parents),
  },
  {
    title: t("monitoring.kubernetes.httproutes.colHostnames"),
    subtitle: t("monitoring.kubernetes.httproutes.colHostnamesSub"),
    key: "hostnames",
    width: 280,
    render: (row) => h("span", { class: "cell-wrap" }, row.hostnames),
  },
  {
    title: t("monitoring.kubernetes.httproutes.colBackends"),
    subtitle: t("monitoring.kubernetes.httproutes.colBackendsSub"),
    key: "backends",
    width: 320,
    render: (row) => h("span", { class: "cell-wrap" }, row.backends),
  },
  {
    title: t("monitoring.kubernetes.httproutes.colRules"),
    subtitle: t("monitoring.kubernetes.httproutes.colRulesSub"),
    key: "ruleCount",
    width: 100,
    align: "right",
    sorter: (a, b) => a.ruleCount - b.ruleCount,
  },
  {
    title: t("monitoring.kubernetes.shared.colAge"),
    subtitle: t("monitoring.kubernetes.shared.colAgeSub"),
    key: "age",
    width: 110,
    align: "right",
  },
  createActionColumn<HttpRouteTableData>(
    [{ key: "view", icon: "carbon:magnify", label: t("monitoring.kubernetes.shared.viewDetails") }],
    (key, row) => {
      if (key === "view") emit("view", row);
    },
  ),
]);
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.kubernetes.httproutes.listTitle')"
    icon="branch"
    :columns="columns"
    :data="data"
    :loading="loading"
    :scroll-x="1480"
    searchable
    :search-placeholder="t('monitoring.kubernetes.httproutes.searchPlaceholder')"
    exportable
    export-filename="kubernetes-httproutes"
    show-count
    :count-label="t('common.items')"
  />
</template>

<script setup lang="ts">
/**
 * DeploymentsSection — the Deployments datatable. Service, version, environment,
 * provider, status badge, commit ref, started time. Row click opens the detail.
 * Grouped in one TfoSectionCard.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import {
  TfoSectionCard,
  TfoDataTable,
  TfoBadge,
  TfoTableHeaderCell,
  createActionColumn,
  timeCell,
} from "@/platform";
import { getExportFilename } from "@/utils/export";
import type { Deployment, DeploymentStatus } from "@/api/deployment-tracking";

defineProps<{
  deployments: Deployment[];
  loading: boolean;
}>();

const emit = defineEmits<{ "row-click": [deployment: Deployment] }>();

const { t } = useI18n();

const STATUS_VARIANT: Record<
  DeploymentStatus,
  "error" | "warning" | "success" | "info" | "default"
> = {
  queued: "default",
  running: "info",
  success: "success",
  failed: "error",
  rolled_back: "warning",
};

const columns = computed<DataTableColumns<Deployment>>(() => [
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("operations.deployments.col.service"),
        caption: t("operations.deployments.colSub.service"),
      }),
    key: "service",
    width: 180,
    render: (row) => h("span", { style: { fontWeight: 600 } }, row.service),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("operations.deployments.col.version"),
        caption: t("operations.deployments.colSub.version"),
      }),
    key: "version",
    width: 140,
    render: (row) =>
      h("span", { style: { fontFamily: "Inter, monospace" } }, row.version),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("operations.deployments.col.environment"),
        caption: t("operations.deployments.colSub.environment"),
      }),
    key: "environment",
    width: 140,
    render: (row) => h("span", {}, row.environment),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("operations.deployments.col.provider"),
        caption: t("operations.deployments.colSub.provider"),
      }),
    key: "provider",
    width: 120,
    render: (row) => h("span", { style: { textTransform: "capitalize" } }, row.provider),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("operations.deployments.col.status"),
        caption: t("operations.deployments.colSub.status"),
      }),
    key: "status",
    width: 140,
    render: (row) =>
      h(
        TfoBadge,
        { variant: STATUS_VARIANT[row.status] },
        { default: () => t(`operations.deployments.status.${row.status}`) },
      ),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("operations.deployments.col.commit"),
        caption: t("operations.deployments.colSub.commit"),
      }),
    key: "commitRef",
    width: 150,
    render: (row) =>
      h(
        "span",
        { style: { fontFamily: "Inter, monospace", fontSize: "11px" } },
        row.commitRef || row.commitSha || "—",
      ),
  },
  {
    title: () =>
      h(TfoTableHeaderCell, {
        label: t("operations.deployments.col.started"),
        caption: t("operations.deployments.colSub.started"),
      }),
    key: "startedAt",
    width: 180,
    sorter: (a, b) => (a.startedAt || "").localeCompare(b.startedAt || ""),
    render: (row) => timeCell(row.startedAt),
  },
  createActionColumn<Deployment>(
    [
      {
        key: "view",
        icon: "magnify",
        label: t("operations.deployments.action.view"),
      },
    ],
    (_key, row) => emit("row-click", row),
  ),
]);

const rowKey = (row: Deployment) => row.id;
const scrollX = 1180;
</script>

<template>
  <TfoSectionCard
    :title="t('operations.deployments.listTitle')"
    icon="carbon:rocket"
  >
    <TfoDataTable
      :title="t('operations.deployments.table.title')"
      :subtitle="t('operations.deployments.table.subtitle')"
      icon="carbon:rocket"
      show-count
      :count-label="t('operations.deployments.table.countLabel')"
      searchable
      :search-placeholder="t('operations.deployments.table.searchPlaceholder')"
      exportable
      :export-filename="getExportFilename('deployments')"
      :columns="columns"
      :data="deployments"
      :loading="loading"
      :row-key="rowKey"
      :scroll-x="scrollX"
      size="small"
    />
  </TfoSectionCard>
</template>

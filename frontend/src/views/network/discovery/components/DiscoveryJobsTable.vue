<script setup lang="ts">
// Discovery jobs datatable — CIDR, status, scan counters, and start time.
import { computed, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import { timeCell } from "@/platform";
import type { NicDiscoveryJob, NicDiscoveryStatus } from "@/api/network-infrastructure";

const props = defineProps<{ jobs: NicDiscoveryJob[]; loading: boolean }>();

const { t } = useI18n();
const collapsed = ref(false);

const STATUS_VARIANT: Record<NicDiscoveryStatus, "success" | "warning" | "error" | "info"> = {
  completed: "success",
  running: "warning",
  pending: "info",
  failed: "error",
};

const columns = computed<DataTableColumns<NicDiscoveryJob>>(() => [
  {
    title: t("network.discovery.table.cidr"),
    key: "cidrRange",
    minWidth: 160,
    render: (row) =>
      h("span", { style: { fontFamily: "monospace", fontSize: "0.8125rem" } }, row.cidrRange),
  },
  {
    title: t("network.discovery.table.status"),
    key: "status",
    width: 120,
    render: (row) =>
      h(
        TfoBadge,
        { variant: STATUS_VARIANT[row.status] ?? "info" },
        { default: () => t(`network.discovery.status.${row.status}`) },
      ),
  },
  {
    title: t("network.discovery.table.protocols"),
    key: "protocols",
    minWidth: 160,
    render: (row) => (row.protocols ?? []).join(", ") || "—",
  },
  {
    title: t("network.discovery.table.scanned"),
    key: "hostsScanned",
    width: 120,
    align: "right",
  },
  {
    title: t("network.discovery.table.found"),
    key: "hostsFound",
    width: 110,
    align: "right",
  },
  {
    title: t("network.discovery.table.created"),
    key: "devicesCreated",
    width: 120,
    align: "right",
  },
  {
    title: t("network.discovery.table.started"),
    key: "startedAt",
    width: 190,
    align: "center",
    render: (row) => (row.startedAt ? timeCell(row.startedAt) : "—"),
  },
]);
</script>

<template>
  <TfoSectionCard
    :title="t('network.discovery.table.title')"
    :subtitle="t('network.discovery.table.subtitle')"
    icon="carbon:search"
    accent="primary"
    v-model:collapsed="collapsed"
  >
    <TfoDataTable
      :columns="columns"
      :data="props.jobs"
      :loading="props.loading"
      :scroll-x="980"
      size="small"
      show-count
      :count-label="t('network.discovery.table.countLabel')"
      searchable
      :search-placeholder="t('network.discovery.table.searchPlaceholder')"
      :search-columns="['cidrRange', 'status']"
      exportable
      export-filename="network-discovery-jobs"
      :empty-text="t('network.discovery.table.empty')"
    />
  </TfoSectionCard>
</template>

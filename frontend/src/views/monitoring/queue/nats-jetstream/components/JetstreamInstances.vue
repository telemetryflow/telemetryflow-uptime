<script setup lang="ts">
import { h, computed } from "vue";
import type { DataTableColumns } from "naive-ui";
import { useI18n } from "vue-i18n";
import { TfoBadge, TfoDataTable, TfoTableActionMenu, timeCell } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoTableHeaderCell from "@/platform/components/tables/TfoTableHeaderCell.vue";
import type { NatsJetStreamInstance } from "@/api/queue-nats-jetstream";

interface Props {
  instances: NatsJetStreamInstance[];
  loading?: boolean;
}
const props = withDefaults(defineProps<Props>(), { loading: false });

const emit = defineEmits<{ view: [id: string] }>();

const { t } = useI18n();

function statusVariant(
  status: string,
): "success" | "warning" | "error" | "default" {
  if (status === "healthy") return "success";
  if (status === "degraded") return "warning";
  if (status === "unreachable") return "error";
  return "default";
}

const columns = computed<DataTableColumns<NatsJetStreamInstance>>(() => [
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.instances"), caption: t("monitoring.queue.shared.nameCaption") }),
    key: "displayName",
    minWidth: 220,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.inventory.colEndpoint"), caption: t("monitoring.queue.inventory.hostPortCaption") }),
    key: "host",
    width: 220,
    render: (row) => `${row.host}:${row.port}`,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.version"), caption: t("monitoring.queue.shared.versionCaption") }),
    key: "version",
    width: 110,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.statusCaption"), caption: t("monitoring.queue.inventory.healthCaption") }),
    key: "status",
    width: 130,
    render: (row) => h(TfoBadge, { variant: statusVariant(row.status) }, () => row.status),
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.servers"), caption: t("monitoring.queue.shared.serversCaption") }),
    key: "brokerCount",
    width: 110,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.replicationFactor"), caption: t("monitoring.queue.shared.replicationCaption") }),
    key: "replicationFactor",
    width: 110,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.lastSeen"), caption: t("monitoring.queue.shared.lastSeenCaption") }),
    key: "lastSeenAt",
    width: 180,
    render: (row) => timeCell(row.lastSeenAt),
  },
  {
    title: t("monitoring.queue.shared.action"),
    key: "actions",
    align: "center",
    width: 100,
    render: (row) =>
      h(TfoTableActionMenu, {
        actions: [{ key: "view", label: t("monitoring.queue.shared.view"), icon: "carbon:magnify" }],
        onAction: () => emit("view", row.id),
      }),
  },
]);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.queue.shared.instances')"
    icon="carbon:datacenter"
  >
    <TfoDataTable
      :columns="columns"
      :data="props.instances"
      :loading="props.loading"
      :scroll-x="1180"
      :row-key="(row: NatsJetStreamInstance) => row.id"
      searchable
      :search-keys="['displayName', 'host', 'version']"
      show-count
      :count-label="t('monitoring.queue.shared.countInstances')"
      exportable
      export-filename="nats-jetstream-instances"
      @row-click="(row: NatsJetStreamInstance) => emit('view', row.id)"
    />
  </TfoSectionCard>
</template>

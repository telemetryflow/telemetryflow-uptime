<script setup lang="ts">
import { h, computed } from "vue";
import type { DataTableColumns } from "naive-ui";
import { useI18n } from "vue-i18n";
import { TfoBadge, TfoDataTable, TfoTableActionMenu } from "@/platform";
import { formatCompactNumber } from "@/utils/format";
import type { QueueInventoryItem } from "@/api/queue-inventory";

interface Props {
  instances: QueueInventoryItem[];
  loading?: boolean;
}
const props = withDefaults(defineProps<Props>(), { loading: false });

const emit = defineEmits<{
  action: [key: string, row: QueueInventoryItem];
  "row-click": [row: QueueInventoryItem];
}>();

const { t } = useI18n();

const ENGINE_LABELS: Record<string, string> = {
  kafka: "Kafka",
  "confluent-kafka": "Confluent Kafka",
  rabbitmq: "RabbitMQ",
  "nats-core": "NATS Core",
  "nats-jetstream": "NATS JetStream",
  mqtt: "MQTT",
  "pub-sub": "Pub/Sub",
};

function statusVariant(
  status: string,
): "success" | "warning" | "error" | "default" {
  if (status === "healthy") return "success";
  if (status === "degraded") return "warning";
  if (status === "unreachable") return "error";
  return "default";
}

const columns = computed<DataTableColumns<QueueInventoryItem>>(() => [
  {
    title: t("monitoring.queue.shared.cluster"),
    subtitle: t("monitoring.queue.shared.nameCaption"),
    key: "name",
    minWidth: 220,
  },
  {
    title: t("monitoring.queue.inventory.colEngine"),
    subtitle: t("monitoring.queue.inventory.queueTypeCaption"),
    key: "type",
    width: 160,
    render: (row) =>
      h(TfoBadge, { variant: "info" }, () => ENGINE_LABELS[row.type] ?? row.type),
  },
  {
    title: t("monitoring.queue.inventory.colEndpoint"),
    subtitle: t("monitoring.queue.inventory.hostPortCaption"),
    key: "host",
    width: 200,
    render: (row) => `${row.host}:${row.port}`,
  },
  {
    title: t("monitoring.queue.shared.statusCaption"),
    subtitle: t("monitoring.queue.inventory.healthCaption"),
    key: "status",
    width: 120,
    render: (row) =>
      h(TfoBadge, { variant: statusVariant(row.status) }, () => row.status),
  },
  {
    title: t("monitoring.queue.shared.throughput"),
    subtitle: t("monitoring.queue.shared.messagesPerSecSpaced"),
    key: "messagesPerSec",
    width: 140,
    render: (row) => formatCompactNumber(row.messagesPerSec ?? 0),
  },
  {
    title: t("monitoring.queue.shared.consumerLag"),
    subtitle: t("monitoring.queue.shared.messagesBehindCaption"),
    key: "consumerLag",
    width: 140,
    render: (row) => formatCompactNumber(row.consumerLag ?? 0),
  },
  {
    title: t("monitoring.queue.shared.action"),
    key: "actions",
    align: "center",
    width: 100,
    render: (row) =>
      h(TfoTableActionMenu, {
        actions: [{ key: "view", label: t("monitoring.queue.shared.view"), icon: "carbon:magnify" }],
        onAction: (key: string) => emit("action", key, row),
      }),
  },
]);
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.queue.shared.instances')"
    icon="carbon:data-table"
    :columns="columns"
    :data="props.instances"
    :loading="props.loading"
    :scroll-x="880"
    :row-key="(row: QueueInventoryItem) => row.id"
    searchable
    :search-keys="['name', 'host', 'type']"
    show-count
    :count-label="t('monitoring.queue.shared.countInstances')"
    exportable
    export-filename="queue-inventory"
    @row-click="(row: QueueInventoryItem) => emit('row-click', row)"
  />
</template>

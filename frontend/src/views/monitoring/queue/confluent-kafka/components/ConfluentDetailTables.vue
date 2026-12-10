<script setup lang="ts">
import { computed } from "vue";
import type { DataTableColumns } from "naive-ui";
import { useI18n } from "vue-i18n";
import { TfoDataTable } from "@/platform";
import type { ConfluentTopicRow } from "@/api/queue-confluent-kafka";

interface Props {
  topics: ConfluentTopicRow[];
  loading?: boolean;
}
defineProps<Props>();

const { t } = useI18n();

function formatBytes(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  if (bytes >= 1e3) return `${(bytes / 1e3).toFixed(1)} KB`;
  return `${bytes} B`;
}

const columns = computed<DataTableColumns<ConfluentTopicRow>>(() => [
  { title: t("monitoring.queue.shared.colTopic"), subtitle: t("monitoring.queue.shared.nameCaption"), key: "name", minWidth: 220 },
  { title: t("monitoring.queue.shared.colPartitions"), subtitle: t("monitoring.queue.shared.countCaption"), key: "partitions", width: 110 },
  { title: t("monitoring.queue.shared.colRf"), subtitle: t("monitoring.queue.shared.replicationCaption"), key: "replicationFactor", width: 110 },
  { title: t("monitoring.queue.shared.throughput"), subtitle: t("monitoring.queue.shared.msgSecCaption"), key: "messagesPerSec", width: 130, render: (r) => r.messagesPerSec.toLocaleString() },
  { title: t("monitoring.queue.shared.size"), subtitle: t("monitoring.queue.shared.onDiskCaption"), key: "sizeBytes", width: 120, render: (r) => formatBytes(r.sizeBytes) },
  { title: t("monitoring.queue.shared.lag"), subtitle: t("monitoring.queue.shared.consumerCaption"), key: "consumerLag", width: 110, render: (r) => r.consumerLag.toLocaleString() },
]);
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.queue.shared.topics')"
    icon="carbon:categories"
    :columns="columns"
    :data="topics"
    :loading="loading"
    :scroll-x="800"
    :row-key="(row: any) => row.name"
    searchable
    :search-keys="['name']"
    show-count
    :count-label="t('monitoring.queue.shared.countTopics')"
    exportable
    export-filename="confluent-topics"
  />
</template>

<script setup lang="ts">
import { h, computed } from "vue";
import type { DataTableColumns } from "naive-ui";
import { useI18n } from "vue-i18n";
import { TfoDataTable, TfoBadge } from "@/platform";
import type {
  ConfluentTopicRow,
  ConfluentConsumerGroupRow,
} from "@/api/queue-confluent-kafka";

interface Props {
  topics: ConfluentTopicRow[];
  consumerGroups: ConfluentConsumerGroupRow[];
  loading?: boolean;
}
defineProps<Props>();

const emit = defineEmits<{ view: [row: ConfluentTopicRow | ConfluentConsumerGroupRow] }>();

const { t } = useI18n();

function formatBytes(bytes: number): string {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(1)} MB`;
  if (bytes >= 1e3) return `${(bytes / 1e3).toFixed(1)} KB`;
  return `${bytes} B`;
}

const stateVariant = (s: string): "success" | "warning" | "default" =>
  s === "Stable" ? "success" : s === "Rebalancing" ? "warning" : "default";

const topicColumns = computed<DataTableColumns<ConfluentTopicRow>>(() => [
  { title: t("monitoring.queue.shared.colTopic"), subtitle: t("monitoring.queue.shared.nameCaption"), key: "name", minWidth: 220 },
  { title: t("monitoring.queue.shared.colPartitions"), subtitle: t("monitoring.queue.shared.countCaption"), key: "partitions", width: 110 },
  { title: t("monitoring.queue.shared.colRf"), subtitle: t("monitoring.queue.shared.replicationCaption"), key: "replicationFactor", width: 110 },
  { title: t("monitoring.queue.shared.throughput"), subtitle: t("monitoring.queue.shared.msgSecCaption"), key: "messagesPerSec", width: 130, render: (r) => r.messagesPerSec.toLocaleString() },
  { title: t("monitoring.queue.shared.size"), subtitle: t("monitoring.queue.shared.onDiskCaption"), key: "sizeBytes", width: 120, render: (r) => formatBytes(r.sizeBytes) },
  { title: t("monitoring.queue.shared.lag"), subtitle: t("monitoring.queue.shared.consumerCaption"), key: "consumerLag", width: 110, render: (r) => r.consumerLag.toLocaleString() },
]);

const groupColumns = computed<DataTableColumns<ConfluentConsumerGroupRow>>(() => [
  { title: t("monitoring.queue.shared.colGroup"), subtitle: t("monitoring.queue.shared.consumerGroupIdCaption"), key: "groupId", minWidth: 220 },
  {
    title: t("monitoring.queue.shared.colState"),
    subtitle: t("monitoring.queue.shared.statusCaption"),
    key: "state",
    width: 120,
    render: (r) => h(TfoBadge, { variant: stateVariant(r.state) }, { default: () => r.state }),
  },
  { title: t("monitoring.queue.shared.colMembers"), subtitle: t("monitoring.queue.shared.activeCaption"), key: "members", width: 110 },
  { title: t("monitoring.queue.shared.topics"), subtitle: t("monitoring.queue.shared.subscribedCaption"), key: "topics", width: 110 },
  { title: t("monitoring.queue.shared.colTotalLag"), subtitle: t("monitoring.queue.shared.messagesCaption"), key: "totalLag", width: 130, render: (r) => r.totalLag.toLocaleString() },
]);
</script>

<template>
  <div class="grid grid--2">
    <TfoDataTable
      :title="t('monitoring.queue.shared.consumerGroups')"
      icon="carbon:group"
      :columns="groupColumns"
      :data="consumerGroups"
      :loading="loading"
      :scroll-x="690"
      :row-key="(row: any) => row.groupId"
      searchable
      :search-keys="['groupId']"
      show-count
      :count-label="t('monitoring.queue.shared.countConsumerGroups')"
      exportable
      export-filename="confluent-consumer-groups"
      @row-click="(row: any) => emit('view', row)"
    />
    <TfoDataTable
      :title="t('monitoring.queue.shared.topics')"
      icon="carbon:categories"
      :columns="topicColumns"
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
      @row-click="(row: any) => emit('view', row)"
    />
  </div>
</template>

<script setup lang="ts">
import { h, computed, ref } from "vue";
import type { DataTableColumns } from "naive-ui";
import { useI18n } from "vue-i18n";
import { TfoDataTable, TfoTableActionMenu } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoTableHeaderCell from "@/platform/components/tables/TfoTableHeaderCell.vue";
import type {
  JetStreamStreamRow,
  JetStreamConsumerRow,
} from "@/api/queue-nats-jetstream";

const props = defineProps<{
  streams: JetStreamStreamRow[];
  consumers: JetStreamConsumerRow[];
  loading?: boolean;
}>();

const emit = defineEmits<{ "stream-select": [name: string] }>();

const { t } = useI18n();

const streamsCollapsed = ref(false);
const consumersCollapsed = ref(false);

const fmt = (n: number) => n.toLocaleString();
const fmtBytes = (n: number) => {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`;
  return `${(n / 1e3).toFixed(0)} KB`;
};

const streamColumns = computed<DataTableColumns<JetStreamStreamRow>>(() => [
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colStream"), caption: t("monitoring.queue.shared.nameCaption") }), key: "name", minWidth: 220 },
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colSubjects"), caption: t("monitoring.queue.shared.boundSubjectsCaption") }), key: "subjects", width: 130 },
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colMessages"), caption: t("monitoring.queue.shared.storedCaption") }), key: "messages", width: 130, render: (r) => fmt(r.messages) },
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.size"), caption: t("monitoring.queue.shared.onDiskCaption") }), key: "bytes", width: 120, render: (r) => fmtBytes(r.bytes) },
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colConsumers"), caption: t("monitoring.queue.shared.attachedCaption") }), key: "consumers", width: 130 },
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colStorage"), caption: t("monitoring.queue.shared.backendCaption") }), key: "storage", width: 130 },
  {
    title: t("monitoring.queue.shared.action"),
    key: "actions",
    align: "center",
    width: 100,
    render: (row) =>
      h(TfoTableActionMenu, {
        actions: [{ key: "view", label: t("monitoring.queue.shared.view"), icon: "carbon:magnify" }],
        onAction: () => emit("stream-select", row.name),
      }),
  },
]);

const consumerColumns = computed<DataTableColumns<JetStreamConsumerRow>>(() => [
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colConsumer"), caption: t("monitoring.queue.shared.nameCaption") }), key: "name", minWidth: 220 },
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colStream"), caption: t("monitoring.queue.shared.sourceCaption") }), key: "stream", width: 130 },
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colPending"), caption: t("monitoring.queue.shared.unprocessedCaption") }), key: "pending", width: 120, render: (r) => fmt(r.pending) },
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colAckPending"), caption: t("monitoring.queue.shared.awaitingAckCaption") }), key: "ackPending", width: 140, render: (r) => fmt(r.ackPending) },
  { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colDelivered"), caption: t("monitoring.queue.shared.totalCaption") }), key: "delivered", width: 130, render: (r) => fmt(r.delivered) },
]);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.queue.shared.streams')"
    icon="carbon:datastore"
    v-model:collapsed="streamsCollapsed"
  >
    <TfoDataTable
      :columns="streamColumns"
      :data="props.streams"
      :loading="loading"
      :scroll-x="960"
      :row-key="(row: any) => row.name"
      searchable
      :search-keys="['name', 'storage']"
      show-count
      :count-label="t('monitoring.queue.shared.countStreams')"
      exportable
      export-filename="jetstream-streams"
    />
  </TfoSectionCard>
  <TfoSectionCard
    :title="t('monitoring.queue.shared.colConsumers')"
    icon="carbon:group"
    v-model:collapsed="consumersCollapsed"
  >
    <TfoDataTable
      :columns="consumerColumns"
      :data="props.consumers"
      :loading="loading"
      :scroll-x="740"
      :row-key="(row: any) => row.name"
      searchable
      :search-keys="['name', 'stream']"
      show-count
      :count-label="t('monitoring.queue.shared.countConsumers')"
      exportable
      export-filename="jetstream-consumers"
    />
  </TfoSectionCard>
</template>

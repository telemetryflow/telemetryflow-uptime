<script setup lang="ts">
import { h, computed, ref } from "vue";
import type { DataTableColumns } from "naive-ui";
import { useI18n } from "vue-i18n";
import { TfoDataTable, TfoBadge, TfoTableActionMenu } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { RabbitmqQueueRow, RabbitmqExchangeRow } from "@/api/queue-rabbitmq";

const props = defineProps<{
  queues: RabbitmqQueueRow[];
  exchanges: RabbitmqExchangeRow[];
  loading?: boolean;
}>();

const emit = defineEmits<{ "view-queue": [name: string] }>();

const { t } = useI18n();

const queuesCollapsed = ref(false);
const exchangesCollapsed = ref(false);

const stateVariant = (s: string): "success" | "warning" | "default" =>
  s === "running" ? "success" : s === "flow" ? "warning" : "default";

const queueColumns = computed<DataTableColumns<RabbitmqQueueRow>>(() => [
  { title: t("monitoring.queue.shared.colQueue"), subtitle: t("monitoring.queue.shared.nameCaption"), key: "name", minWidth: 220 },
  { title: t("monitoring.queue.shared.colVhost"), subtitle: t("monitoring.queue.shared.virtualHostCaption"), key: "vhost", width: 150 },
  { title: t("monitoring.queue.shared.colReady"), subtitle: t("monitoring.queue.shared.messagesReadyCaption"), key: "messagesReady", width: 120 },
  { title: t("monitoring.queue.shared.colUnacked"), subtitle: t("monitoring.queue.shared.unacknowledgedCaption"), key: "messagesUnacked", width: 130 },
  { title: t("monitoring.queue.shared.colConsumers"), subtitle: t("monitoring.queue.shared.activeCaption"), key: "consumers", width: 130 },
  { title: t("monitoring.queue.shared.colRate"), subtitle: t("monitoring.queue.shared.msgSCaption"), key: "messageRate", width: 110 },
  {
    title: t("monitoring.queue.shared.colState"),
    subtitle: t("monitoring.queue.shared.statusCaption"),
    key: "state",
    width: 120,
    render: (row) => h(TfoBadge, { variant: stateVariant(row.state) }, { default: () => row.state }),
  },
  {
    title: t("monitoring.queue.shared.action"),
    key: "actions",
    align: "center",
    width: 100,
    render: (row) =>
      h(TfoTableActionMenu, {
        actions: [{ key: "view", label: t("monitoring.queue.shared.view"), icon: "carbon:magnify" }],
        onAction: () => emit("view-queue", row.name),
      }),
  },
]);

const exchangeColumns = computed<DataTableColumns<RabbitmqExchangeRow>>(() => [
  { title: t("monitoring.queue.shared.colExchange"), subtitle: t("monitoring.queue.shared.nameCaption"), key: "name", minWidth: 220 },
  { title: t("monitoring.queue.shared.colType"), subtitle: t("monitoring.queue.shared.routingCaption"), key: "type", width: 130 },
  { title: t("monitoring.queue.shared.colVhost"), subtitle: t("monitoring.queue.shared.virtualHostCaption"), key: "vhost", width: 150 },
  { title: t("monitoring.queue.shared.colRateIn"), subtitle: t("monitoring.queue.shared.msgSCaption"), key: "messageRateIn", width: 130 },
  { title: t("monitoring.queue.shared.colRateOut"), subtitle: t("monitoring.queue.shared.msgSCaption"), key: "messageRateOut", width: 130 },
]);

void props;
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="queuesCollapsed"
    :title="t('monitoring.queue.shared.queues')"
    icon="carbon:list"
  >
    <TfoDataTable
      :columns="queueColumns"
      :data="queues"
      :loading="loading"
      :scroll-x="1080"
      :row-key="(row: any) => row.name"
      searchable
      :search-keys="['name', 'vhost']"
      show-count
      :count-label="t('monitoring.queue.shared.countQueues')"
      exportable
      export-filename="rabbitmq-queues"
      @row-click="(row: any) => emit('view-queue', row.name)"
    />
  </TfoSectionCard>
  <TfoSectionCard
    v-model:collapsed="exchangesCollapsed"
    :title="t('monitoring.queue.shared.exchanges')"
    icon="carbon:flow"
  >
    <TfoDataTable
      :columns="exchangeColumns"
      :data="exchanges"
      :loading="loading"
      :scroll-x="760"
      :row-key="(row: any) => row.name"
      searchable
      :search-keys="['name', 'vhost']"
      show-count
      :count-label="t('monitoring.queue.shared.countExchanges')"
      exportable
      export-filename="rabbitmq-exchanges"
    />
  </TfoSectionCard>
</template>

<script setup lang="ts">
import { h, computed, ref } from "vue";
import type { DataTableColumns } from "naive-ui";
import { useI18n } from "vue-i18n";
import { TfoDataTable, TfoBadge } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { RabbitmqQueueRow } from "@/api/queue-rabbitmq";

defineProps<{ queues: RabbitmqQueueRow[]; loading?: boolean }>();

const { t } = useI18n();

const collapsed = ref(false);

const stateVariant = (s: string): "success" | "warning" | "default" =>
  s === "running" ? "success" : s === "flow" ? "warning" : "default";

const columns = computed<DataTableColumns<RabbitmqQueueRow>>(() => [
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
]);
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="collapsed"
    :title="t('monitoring.queue.shared.queues')"
    icon="carbon:list"
  >
    <TfoDataTable
      :columns="columns"
      :data="queues"
      :loading="loading"
      :scroll-x="980"
      :row-key="(row: any) => row.name"
      searchable
      :search-keys="['name', 'vhost']"
      show-count
      :count-label="t('monitoring.queue.shared.countQueues')"
      exportable
      export-filename="rabbitmq-queues"
    />
  </TfoSectionCard>
</template>

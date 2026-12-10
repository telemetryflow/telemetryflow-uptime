<script setup lang="ts">
import { ref } from "vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import type { DataTableColumns } from "naive-ui";
import type { PubSubSubscriptionRow } from "@/api/queue-pubsub";
import { useI18n } from "vue-i18n";

defineProps<{
  subscriptions: PubSubSubscriptionRow[];
  subscriptionColumns: DataTableColumns<PubSubSubscriptionRow>;
  loading?: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="collapsed"
    :title="t('monitoring.queue.pubsub.subscriptionsList')"
    icon="carbon:group"
  >
    <TfoDataTable
      :columns="subscriptionColumns"
      :data="subscriptions"
      :loading="loading"
      :scroll-x="1310"
      :row-key="(row: any) => row.subscription"
      searchable
      :search-keys="['subscription', 'topic', 'status']"
      show-count
      :count-label="t('monitoring.queue.pubsub.countSubscriptions')"
      exportable
      export-filename="pubsub-subscriptions"
    />
  </TfoSectionCard>
</template>

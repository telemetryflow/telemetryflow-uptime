<script setup lang="ts">
import { ref } from "vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import type { DataTableColumns } from "naive-ui";
import type { KafkaConsumerGroupRow, KafkaTopicRow } from "@/api/queue-kafka";
import { useI18n } from "vue-i18n";

defineProps<{
  groups: KafkaConsumerGroupRow[];
  topics: KafkaTopicRow[];
  groupColumns: DataTableColumns<KafkaConsumerGroupRow>;
  topicColumns: DataTableColumns<KafkaTopicRow>;
  loading?: boolean;
}>();

const { t } = useI18n();
const groupsCollapsed = ref(false);
const topicsCollapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="groupsCollapsed"
    :title="t('monitoring.queue.shared.consumerGroups')"
    icon="carbon:group"
  >
    <TfoDataTable
      :columns="groupColumns"
      :data="groups"
      :loading="loading"
      :scroll-x="700"
      :row-key="(row: any) => row.groupId"
      searchable
      :search-keys="['groupId', 'state']"
      show-count
      :count-label="t('monitoring.queue.shared.countConsumerGroups')"
      exportable
      export-filename="kafka-consumer-groups"
    />
  </TfoSectionCard>

  <TfoSectionCard
    v-model:collapsed="topicsCollapsed"
    :title="t('monitoring.queue.shared.topics')"
    icon="carbon:categories"
  >
    <TfoDataTable
      :columns="topicColumns"
      :data="topics"
      :loading="loading"
      :scroll-x="780"
      :row-key="(row: any) => row.name"
      searchable
      :search-keys="['name']"
      show-count
      :count-label="t('monitoring.queue.shared.countTopics')"
      exportable
      export-filename="kafka-topics"
    />
  </TfoSectionCard>
</template>

<script setup lang="ts">
import { ref } from "vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import type { DataTableColumns } from "naive-ui";
import type { KafkaTopicRow } from "@/api/queue-kafka";
import { useI18n } from "vue-i18n";

defineProps<{
  topics: KafkaTopicRow[];
  columns: DataTableColumns<KafkaTopicRow>;
  loading?: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="collapsed"
    :title="t('monitoring.queue.shared.topics')"
    icon="carbon:categories"
  >
    <TfoDataTable
      :columns="columns"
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

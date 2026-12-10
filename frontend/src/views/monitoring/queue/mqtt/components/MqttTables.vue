<script setup lang="ts">
import { ref } from "vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import type { DataTableColumns } from "naive-ui";
import type { MqttTopicRow } from "@/api/queue-mqtt";
import { useI18n } from "vue-i18n";

defineProps<{
  topics: MqttTopicRow[];
  topicColumns: DataTableColumns<MqttTopicRow>;
  loading?: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="collapsed"
    :title="t('monitoring.queue.mqtt.topicsList')"
    icon="carbon:categories"
  >
    <TfoDataTable
      :columns="topicColumns"
      :data="topics"
      :loading="loading"
      :scroll-x="1030"
      :row-key="(row: any) => row.topic"
      searchable
      :search-keys="['topic']"
      show-count
      :count-label="t('monitoring.queue.shared.countTopics')"
      exportable
      export-filename="mqtt-topics"
    />
  </TfoSectionCard>
</template>

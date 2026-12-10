<script setup lang="ts">
import TfoTopListCard from "@/platform/components/data/TfoTopListCard.vue";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import { useI18n } from "vue-i18n";

withDefaults(
  defineProps<{
    topTopics: TopListItem[];
    topGroupsByLag: TopListItem[];
    loading?: boolean;
  }>(),
  { loading: false },
);

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--2">
    <TfoTopListCard
      :title="t('monitoring.queue.kafka.topTopics')"
      icon="carbon:categories"
      :items="topTopics"
      :loading="loading"
      :empty-text="t('monitoring.queue.kafka.noTopicActivity')"
    />
    <TfoTopListCard
      :title="t('monitoring.queue.kafka.topGroupsByLag')"
      icon="carbon:timer"
      :items="topGroupsByLag"
      :loading="loading"
      :empty-text="t('monitoring.queue.kafka.noConsumerLag')"
      color="var(--warning)"
    />
  </div>
</template>

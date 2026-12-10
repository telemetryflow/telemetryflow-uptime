<script setup lang="ts">
import TfoTopListCard from "@/platform/components/data/TfoTopListCard.vue";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import { useI18n } from "vue-i18n";

withDefaults(
  defineProps<{
    topTopics: TopListItem[];
    topRetained: TopListItem[];
    loading?: boolean;
  }>(),
  { loading: false },
);

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--2">
    <TfoTopListCard
      :title="t('monitoring.queue.mqtt.topTopics')"
      icon="carbon:categories"
      :items="topTopics"
      :loading="loading"
      :empty-text="t('monitoring.queue.mqtt.noTopicActivity')"
    />
    <TfoTopListCard
      :title="t('monitoring.queue.mqtt.topRetained')"
      icon="carbon:save"
      :items="topRetained"
      :loading="loading"
      :empty-text="t('monitoring.queue.mqtt.noRetained')"
      color="var(--info)"
    />
  </div>
</template>

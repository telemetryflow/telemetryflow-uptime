<script setup lang="ts">
import { TfoTopListCard } from "@/platform";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import { useI18n } from "vue-i18n";

interface Props {
  topTopics: TopListItem[];
  topConsumerGroups: TopListItem[];
  loading?: boolean;
}
defineProps<Props>();

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--2">
    <TfoTopListCard
      :title="t('monitoring.queue.confluent.topTopics')"
      icon="carbon:collapse-categories"
      :items="topTopics"
      :loading="loading"
      :empty-text="t('monitoring.queue.confluent.noTopics')"
      color="#3b82f6"
    />
    <TfoTopListCard
      :title="t('monitoring.queue.confluent.topConsumerGroups')"
      icon="carbon:timer"
      :items="topConsumerGroups"
      :loading="loading"
      :empty-text="t('monitoring.queue.confluent.noConsumerGroups')"
      color="#f59e0b"
    />
  </div>
</template>

<script setup lang="ts">
import TfoTopListCard from "@/platform/components/data/TfoTopListCard.vue";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import { useI18n } from "vue-i18n";

withDefaults(
  defineProps<{
    topSubsByUnacked: TopListItem[];
    topByAckRate: TopListItem[];
    loading?: boolean;
  }>(),
  { loading: false },
);

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--2">
    <TfoTopListCard
      :title="t('monitoring.queue.pubsub.topSubsByUnacked')"
      icon="carbon:warning-alt"
      :items="topSubsByUnacked"
      :loading="loading"
      :empty-text="t('monitoring.queue.pubsub.noUnacked')"
      color="var(--warning)"
    />
    <TfoTopListCard
      :title="t('monitoring.queue.pubsub.topByAckRate')"
      icon="carbon:checkmark-outline"
      :items="topByAckRate"
      :loading="loading"
      :empty-text="t('monitoring.queue.pubsub.noAckRate')"
    />
  </div>
</template>

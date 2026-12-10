<script setup lang="ts">
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import type { PubSubSummary } from "@/api/queue-pubsub";
import { useI18n } from "vue-i18n";

withDefaults(defineProps<{ summary: PubSubSummary | null }>(), {
  summary: null,
});

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('monitoring.queue.shared.topics')"
      :value="summary?.topics ?? 0"
      icon="carbon:categories"
      accent="info"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.pubsub.subscriptions')"
      :value="summary?.subscriptions ?? 0"
      icon="carbon:group"
      accent="primary"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.publishRate')"
      :value="summary?.publishRate ?? 0"
      icon="carbon:arrow-up"
      accent="success"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.pubsub.subscribeRate')"
      :value="summary?.subscribeRate ?? 0"
      icon="carbon:arrow-down"
      accent="success"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.messagesUnacked')"
      :value="summary?.unackedMessages ?? 0"
      icon="carbon:warning-alt"
      accent="warning"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.pubsub.deadLetterTopics')"
      :value="summary?.deadLetterTopics ?? 0"
      icon="carbon:warning"
      accent="error"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.pubsub.avgMessageSize')"
      :value="summary?.avgMessageSize ?? 0"
      icon="carbon:document"
      accent="info"
      format="bytes"
    />
    <TfoStatCard
      :label="t('monitoring.queue.pubsub.totalStorage')"
      :value="summary?.totalStorage ?? 0"
      icon="carbon:cloud"
      accent="primary"
      format="bytes"
    />
  </div>
</template>
